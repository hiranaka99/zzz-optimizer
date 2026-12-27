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
    Subscript([usize; 1], Vec<Literal>),
    /// [selector, default, ...arms], with one interned key per arm.
    Lookup(Vec<usize>, Vec<u32>),
    Text(u32),
    Undefined,
}

/// Keep undefined separate until a numeric operation coerces it to NaN.
/// Text IDs are local to the detached graph. ID 0 names "undefined".
#[derive(Clone, Copy, PartialEq, Serialize, Deserialize)]
pub enum Literal {
    Number(f64),
    Text(u32),
    Undefined,
}

impl Literal {
    pub(crate) fn number(self) -> f64 {
        match self {
            Self::Number(x) => x,
            _ => f64::NAN,
        }
    }
    pub(crate) fn subscript(table: &[Self], index: f64) -> Self {
        if index >= 0. && index.fract() == 0. {
            table
                .get(index as usize)
                .copied()
                .unwrap_or(Self::Undefined)
        } else {
            Self::Undefined
        }
    }
    pub(crate) fn arm(self, keys: &[u32]) -> usize {
        let key = match self {
            Self::Undefined => 0,
            Self::Text(id) => id,
            Self::Number(_) => return 1,
        };
        keys.iter().position(|&id| id == key).map_or(1, |i| i + 2)
    }
}

impl Node {
    pub(crate) fn inputs(&self) -> &[usize] {
        match self {
            Self::Text(_) | Self::Undefined | Self::Const(_) | Self::Read(_) => &[],
            Self::Min(args) | Self::Max(args) | Self::Sum(args) | Self::Prod(args) => args,
            Self::Subscript(args, _) => args,
            Self::Lookup(args, _) => args,
            Self::SumFrac(args) => args,
            Self::Threshold(args) | Self::Match(args) => args,
        }
    }

    pub(crate) fn inputs_mut(&mut self) -> &mut [usize] {
        match self {
            Self::Text(_) | Self::Undefined | Self::Const(_) | Self::Read(_) => &mut [],
            Self::Min(args) | Self::Max(args) | Self::Sum(args) | Self::Prod(args) => args,
            Self::Subscript(args, _) => args,
            Self::Lookup(args, _) => args,
            Self::SumFrac(args) => args,
            Self::Threshold(args) | Self::Match(args) => args,
        }
    }
}

impl Graph {
    /// Grouped preparation may remove identities, but cannot move constants
    /// or flatten operations across the chosen arithmetic boundaries.
    pub(crate) fn specialize(&mut self, slots: &crate::bounds::SlotRanges) {
        self.fold(slots);
        let mut ids = Vec::with_capacity(self.nodes.len());
        for mut node in std::mem::take(&mut self.nodes) {
            for arg in node.inputs_mut() {
                *arg = ids[*arg]
            }
            let unit = if matches!(node, Node::Sum(_)) { 0. } else { 1. };
            if let Node::Sum(args) | Node::Prod(args) = &mut node {
                args.retain(|&id| !matches!(self.nodes[id], Node::Const(x) if x == unit));
                if args.len() == 1 {
                    ids.push(args[0]);
                    continue;
                }
                if args.is_empty() {
                    node = Node::Const(unit)
                }
            }
            ids.push(self.nodes.len());
            self.nodes.push(node);
        }
        for root in &mut self.roots {
            *root = ids[*root]
        }
        self.compact();
    }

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
        self.compact();
    }

    /// Flattening and projection can leave both dead inputs and repeated
    /// reads. Share identical live expressions without changing operand order.
    pub(crate) fn compact(&mut self) {
        use std::{collections::HashMap, mem::discriminant};
        let mut live = vec![false; self.nodes.len()];
        for &root in &self.roots {
            live[root] = true
        }
        for (i, node) in self.nodes.iter().enumerate().rev() {
            if live[i] {
                for &arg in node.inputs() {
                    live[arg] = true
                }
            }
        }
        let mut known = HashMap::new();
        let mut ids = vec![0; self.nodes.len()];
        for (i, mut node) in std::mem::take(&mut self.nodes).into_iter().enumerate() {
            if !live[i] {
                continue;
            }
            for arg in node.inputs_mut() {
                *arg = ids[*arg]
            }
            let key = match &node {
                Node::Const(x) => x.to_bits(),
                Node::Read(k) => *k as u64,
                Node::Text(id) => *id as u64,
                Node::Subscript(..) | Node::Lookup(..) => i as u64,
                _ => 0,
            };
            let id = *known
                .entry((discriminant(&node), key, node.inputs().to_vec()))
                .or_insert(self.nodes.len());
            ids[i] = id;
            if id == self.nodes.len() {
                self.nodes.push(node)
            }
        }
        for root in &mut self.roots {
            *root = ids[*root]
        }
    }
}

pub(crate) fn js_min(a: f64, b: f64) -> f64 {
    if a.is_nan() || a < b || (a == b && a.is_sign_negative()) {
        a
    } else {
        b
    }
}
pub(crate) fn js_max(a: f64, b: f64) -> f64 {
    if a.is_nan() || a > b || (a == b && a.is_sign_positive()) {
        a
    } else {
        b
    }
}
