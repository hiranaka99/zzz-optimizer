use serde::{Deserialize, Serialize};

#[derive(Clone, Serialize, Deserialize)]
pub struct Graph {
    /// In evaluation order, with shared subexpressions listed once.
    pub nodes: Vec<Node>,
    /// Score first, then one root for each active constraint.
    pub roots: Vec<usize>,
}

#[derive(Clone, Serialize, Deserialize)]
pub enum Node {
    Const(f64),
    Read(usize),
    Min(Vec<usize>),
    Sum(Vec<usize>),
    Prod(Vec<usize>),
    Max(Vec<usize>),
    SumFrac([usize; 2]),
    Threshold([usize; 4]),
    Match([usize; 4]),
}

impl Graph {
    pub(crate) fn evaluate(&self, slots: &[Vec<Vec<f64>>], ids: &[usize], values: &mut [f64]) {
        for (i, node) in self.nodes.iter().enumerate() {
            values[i] = node.eval(values, |key| {
                slots
                    .iter()
                    .zip(ids)
                    .fold(0., |sum, (slot, &id)| sum + slot[id][key])
            });
        }
    }

    /// Fold fixed reads and their dependent expressions before deciding
    /// which products may be moved into candidate columns.
    pub(crate) fn fold_fixed(&mut self, slots: &[Vec<Vec<f64>>]) {
        let mut values = vec![0.; self.nodes.len()];
        let mut fixed = vec![false; self.nodes.len()];
        for (i, node) in self.nodes.iter_mut().enumerate() {
            let value = match node {
                Node::Read(key) => {
                    let mut sum = 0.;
                    let mut varies = false;
                    for slot in slots {
                        let value = slot[0][*key];
                        if slot.iter().any(|candidate| candidate[*key] != value) {
                            varies = true;
                            break;
                        }
                        sum += value;
                    }
                    if varies {
                        continue;
                    }
                    sum
                }
                Node::Threshold([_, _, a, b]) | Node::Match([_, _, a, b])
                    if fixed[*a] && fixed[*b] && values[*a] == values[*b] =>
                {
                    values[*a]
                }
                Node::Threshold([x, y, a, b]) if fixed[*x] && fixed[*y] => {
                    let selected = if values[*x] >= values[*y] { *a } else { *b };
                    if !fixed[selected] {
                        continue;
                    }
                    values[selected]
                }
                _ if node.inputs().iter().all(|&id| fixed[id]) => {
                    node.eval(&values, |_| unreachable!())
                }
                _ => continue,
            };
            values[i] = value;
            fixed[i] = true;
            *node = Node::Const(value);
        }
    }
}

impl Node {
    fn eval(&self, values: &[f64], read: impl Fn(usize) -> f64) -> f64 {
        match self {
            Node::Const(x) => *x,
            Node::Read(key) => read(*key),
            Node::Sum(args) => args
                .iter()
                .map(|&a| values[a])
                .reduce(|a, b| a + b)
                .unwrap_or(0.),
            Node::Prod(args) => args.iter().map(|&a| values[a]).product(),
            Node::Max(args) => args
                .iter()
                .fold(f64::NEG_INFINITY, |v, &arg| v.max(values[arg])),
            Node::SumFrac([x, c]) => values[*x] / (values[*x] + values[*c]),
            Node::Match([x, y, yes, no]) => {
                values[if values[*x] == values[*y] { *yes } else { *no }]
            }
            Node::Threshold([x, limit, yes, no]) => {
                values[if values[*x] >= values[*limit] {
                    *yes
                } else {
                    *no
                }]
            }
            Node::Min(args) => args
                .iter()
                .fold(f64::INFINITY, |v, &arg| v.min(values[arg])),
        }
    }
    pub(crate) fn inputs(&self) -> &[usize] {
        match self {
            Self::Const(_) | Self::Read(_) => &[],
            Self::Min(args) | Self::Max(args) | Self::Sum(args) | Self::Prod(args) => args,
            Self::SumFrac(args) => args,
            Self::Threshold(args) | Self::Match(args) => args,
        }
    }

    pub(crate) fn inputs_mut(&mut self) -> &mut [usize] {
        match self {
            Self::Const(_) | Self::Read(_) => &mut [],
            Self::Min(args) | Self::Max(args) | Self::Sum(args) | Self::Prod(args) => args,
            Self::SumFrac(args) => args,
            Self::Threshold(args) | Self::Match(args) => args,
        }
    }
}

impl Graph {
    /// Pando simplifies again after projection. Flatten like operations first,
    /// then combine constants at the front. Keep identities separating a lone
    /// product from a surrounding sum (and vice versa) to protect its grouping.
    pub(crate) fn simplify(&mut self) {
        let mut ids = Vec::new();
        for mut node in std::mem::take(&mut self.nodes) {
            for arg in node.inputs_mut() {
                *arg = ids[*arg];
            }
            if matches!(node, Node::Sum(_) | Node::Prod(_)) {
                let mut flat = vec![];
                for &id in node.inputs() {
                    let child = &self.nodes[id];
                    if std::mem::discriminant(child) == std::mem::discriminant(&node) {
                        flat.extend_from_slice(child.inputs());
                    } else {
                        flat.push(id);
                    }
                }
                if flat.len() == 1 {
                    ids.push(flat[0]);
                    continue;
                }
                node = if matches!(node, Node::Sum(_)) {
                    Node::Sum(flat)
                } else {
                    Node::Prod(flat)
                };
            }
            ids.push(self.nodes.len());
            self.nodes.push(node);
        }
        for root in &mut self.roots {
            *root = ids[*root];
        }

        ids.clear();
        for mut node in std::mem::take(&mut self.nodes) {
            for arg in node.inputs_mut() {
                *arg = ids[*arg];
            }
            let sum = matches!(node, Node::Sum(_));
            if let Node::Sum(args) | Node::Prod(args) = &mut node {
                let unit = if sum { 0. } else { 1. };
                let mut constant = unit;
                let mut terms = vec![];
                for &id in args.iter() {
                    if let Node::Const(x) = self.nodes[id] {
                        constant = if sum { constant + x } else { constant * x };
                    } else {
                        terms.push(id);
                    }
                }
                let count = args.len() - terms.len();
                let protect = count == 1
                    && terms.len() == 1
                    && matches!(
                        (sum, &self.nodes[terms[0]]),
                        (true, Node::Prod(_)) | (false, Node::Sum(_))
                    );
                if count > 1 || (count == 1 && constant == unit && !protect) {
                    if constant != unit {
                        terms.insert(0, self.nodes.len());
                        self.nodes.push(Node::Const(constant));
                    } else if terms.len() == 1 {
                        ids.push(terms[0]);
                        continue;
                    }
                    *args = terms;
                }
            }
            ids.push(self.nodes.len());
            self.nodes.push(node);
        }
        for root in &mut self.roots {
            *root = ids[*root];
        }
    }
}
