//! Inclusive bounds in the same slot and operand order as the evaluator.
//! NaN endpoints mean "unknown", including a possible undefined/NaN value.
//! Such a bound can never reject a build, even inside another comparison.
use crate::{
    Graph, Node, Search, Work,
    graph::{js_max, js_min},
};

#[derive(Clone, Copy, Debug)]
pub(crate) struct Range {
    pub lo: f64,
    pub hi: f64,
}

impl Range {
    pub const UNKNOWN: Self = Self::point(f64::NAN);
    pub const fn point(x: f64) -> Self {
        Self { lo: x, hi: x }
    }
    pub fn fixed(self) -> bool {
        self.lo.to_bits() == self.hi.to_bits() && !self.lo.is_nan()
    }
    pub fn union(self, b: Self) -> Self {
        Self {
            lo: js_min(self.lo, b.lo),
            hi: js_max(self.hi, b.hi),
        }
    }
    fn add(self, b: Self) -> Self {
        let lo = self.lo + b.lo;
        let hi = self.hi + b.hi;
        if lo.is_finite() && hi.is_finite() {
            return Self { lo, hi };
        }
        if lo.is_nan()
            || hi.is_nan()
            || (self.lo == f64::NEG_INFINITY && b.hi == f64::INFINITY)
            || (b.lo == f64::NEG_INFINITY && self.hi == f64::INFINITY)
        {
            Self::UNKNOWN
        } else {
            Self { lo, hi }
        }
    }
    fn corners(self, b: Self, op: impl Fn(f64, f64) -> f64) -> Self {
        let mut r = Self::point(op(self.lo, b.lo));
        for v in [op(self.lo, b.hi), op(self.hi, b.lo), op(self.hi, b.hi)] {
            r = r.union(Self::point(v));
        }
        r
    }
    fn mul(self, b: Self) -> Self {
        if self.lo >= 0. && b.lo >= 0. && self.hi.is_finite() && b.hi.is_finite() {
            return Self {
                lo: self.lo * b.lo,
                hi: self.hi * b.hi,
            };
        }
        let unsafe_product =
            |x: Self, y: Self| x.lo <= 0. && x.hi >= 0. && (!y.lo.is_finite() || !y.hi.is_finite());
        if unsafe_product(self, b) || unsafe_product(b, self) {
            Self::UNKNOWN
        } else {
            self.corners(b, |a, b| a * b)
        }
    }
}

pub(crate) type SlotRanges = Vec<Vec<Range>>;
impl Search {
    /// Scheduling only: tighter table bounds must not change which
    /// branches fold before Pando chooses the arithmetic basis.
    pub(crate) fn may_score_nan(&self) -> bool {
        let slots = self
            .candidates
            .iter()
            .enumerate()
            .map(|(slot, rows)| self.slot_ranges(slot, &(0..rows.len()).collect::<Vec<_>>()))
            .collect();
        let mut values = vec![Range::UNKNOWN; self.graph.nodes.len()];
        let budgets = crate::budget::Budgets::new(self);
        let mut start = 0;
        for (i, node) in self.graph.nodes.iter().enumerate() {
            let Node::Subscript([x], table) = node else {
                continue;
            };
            let Node::Read(key) = self.graph.nodes[*x] else {
                continue;
            };
            self.graph
                .evaluate_bounds(&slots, &mut values, &budgets, start..i);
            start = i;
            let index = values[*x];
            // Fractional indices yield undefined, even between two integers.
            if index.lo >= 0.
                && index.hi < table.len() as f64
                && self
                    .candidates
                    .iter()
                    .flatten()
                    .all(|row| row[key].fract() == 0.)
            {
                values[i] = table[index.lo as usize..=index.hi as usize]
                    .iter()
                    .map(|cell| Range::point(cell.number()))
                    .reduce(Range::union)
                    .unwrap();
                start = i + 1;
            }
        }
        self.graph
            .evaluate_bounds(&slots, &mut values, &budgets, start..self.graph.nodes.len());
        values[self.graph.roots[0]].hi.is_nan()
    }

    pub(crate) fn ranges(&self, work: &Work) -> SlotRanges {
        work.slots
            .iter()
            .enumerate()
            .map(|(i, slot)| self.slot_ranges(i, slot))
            .collect()
    }
    pub(crate) fn slot_ranges(&self, slot: usize, ids: &[usize]) -> Vec<Range> {
        let rows = &self.candidates[slot];
        let mut r: Vec<_> = rows[ids[0]].iter().copied().map(Range::point).collect();
        for &id in &ids[1..] {
            for (bound, &value) in r.iter_mut().zip(&rows[id]) {
                *bound = bound.union(Range::point(value));
            }
        }
        r
    }
}

impl Graph {
    pub(crate) fn bounds(
        &self,
        slots: &SlotRanges,
        values: &mut [Range],
        budgets: &crate::budget::Budgets,
    ) {
        self.evaluate_bounds(slots, values, budgets, 0..self.nodes.len())
    }

    pub(crate) fn evaluate_bounds(
        &self,
        slots: &SlotRanges,
        values: &mut [Range],
        budgets: &crate::budget::Budgets,
        steps: impl Iterator<Item = usize>,
    ) {
        for i in steps {
            let node = &self.nodes[i];
            values[i] = match node {
                Node::Text(_) | Node::Undefined => Range::UNKNOWN,
                Node::Subscript([x], table) => {
                    let index = values[*x];
                    if index.fixed() {
                        Range::point(crate::Literal::subscript(table, index.lo).number())
                    } else {
                        Range::UNKNOWN
                    }
                }
                Node::Lookup(args, _) => args[1..]
                    .iter()
                    .map(|&j| values[j])
                    .reduce(Range::union)
                    .unwrap(),
                Node::Read(k) => {
                    let mut lo = 0.;
                    let mut hi = 0.;
                    for s in slots {
                        lo += s[*k].lo;
                        hi += s[*k].hi
                    }
                    if lo.is_finite() && hi.is_finite() {
                        Range { lo, hi }
                    } else {
                        slots.iter().fold(Range::point(0.), |a, s| a.add(s[*k]))
                    }
                }
                Node::Const(x) => Range::point(*x),
                Node::Sum(args) => {
                    let mut r = args
                        .iter()
                        .map(|&j| values[j])
                        .reduce(Range::add)
                        .unwrap_or(Range::point(0.));
                    r.hi = budgets.upper(i, args, values, r.hi);
                    r
                }
                Node::Prod(args) => args
                    .iter()
                    .map(|&j| values[j])
                    .reduce(Range::mul)
                    .unwrap_or(Range::point(1.)),
                Node::Min(args) | Node::Max(args) => {
                    let (unit, f): (f64, fn(f64, f64) -> f64) = if matches!(node, Node::Min(_)) {
                        (f64::INFINITY, js_min)
                    } else {
                        (f64::NEG_INFINITY, js_max)
                    };
                    args.iter().fold(Range::point(unit), |r, &j| Range {
                        lo: f(r.lo, values[j].lo),
                        hi: f(r.hi, values[j].hi),
                    })
                }
                Node::SumFrac([x, c]) => {
                    let numerator = values[*x];
                    let denominator = numerator.add(values[*c]);
                    if denominator.lo > 0. || denominator.hi < 0. {
                        numerator.corners(denominator, |x, d| x / d)
                    } else {
                        Range::UNKNOWN
                    }
                }
                Node::Threshold([x, y, a, b]) => {
                    if values[*x].lo >= values[*y].hi {
                        values[*a]
                    } else if values[*x].hi < values[*y].lo {
                        values[*b]
                    } else {
                        values[*a].union(values[*b])
                    }
                }
                Node::Match([_, _, a, b]) => values[*a].union(values[*b]),
            }
        }
    }

    /// Collapse proven branches before reaffining. Keep a separate index map
    /// so selecting a varying subtree does not duplicate its arithmetic.
    pub(crate) fn fold(&mut self, slots: &SlotRanges) -> bool {
        let mut bounds = vec![Range::UNKNOWN; self.nodes.len()];
        self.bounds(slots, &mut bounds, &Default::default());
        let mut changed = false;
        let mut ids = Vec::new();
        for (i, mut node) in std::mem::take(&mut self.nodes).into_iter().enumerate() {
            let r = bounds[i];
            if r.fixed() && !matches!(node, Node::Const(_)) {
                node = Node::Const(r.lo);
                changed = true;
            }
            if let Node::Subscript([x], table) = &node
                && bounds[*x].fixed()
            {
                node = match crate::Literal::subscript(table, bounds[*x].lo) {
                    crate::Literal::Text(t) => Node::Text(t),
                    crate::Literal::Number(x) => Node::Const(x),
                    crate::Literal::Undefined => Node::Undefined,
                };
                changed = true;
            }
            if let Node::Lookup(args, keys) = &node {
                let key = match self.nodes[ids[args[0]]] {
                    Node::Text(t) => Some(crate::Literal::Text(t)),
                    Node::Undefined => Some(crate::Literal::Undefined),
                    _ => None,
                };
                if let Some(key) = key {
                    ids.push(ids[args[key.arm(keys)]]);
                    changed = true;
                    continue;
                }
            }
            let min = matches!(node, Node::Min(_));
            match &mut node {
                Node::Threshold([x, y, a, b]) => {
                    if bounds[*x].lo >= bounds[*y].hi || bounds[*x].hi < bounds[*y].lo {
                        ids.push(
                            ids[if bounds[*x].lo >= bounds[*y].hi {
                                *a
                            } else {
                                *b
                            }],
                        );
                        changed = true;
                        continue;
                    }
                }
                Node::Match([x, y, a, b]) if bounds[*x].fixed() && bounds[*y].fixed() => {
                    ids.push(
                        ids[if bounds[*x].lo == bounds[*y].lo {
                            *a
                        } else {
                            *b
                        }],
                    );
                    changed = true;
                    continue;
                }
                Node::Min(args) | Node::Max(args) if !r.lo.is_nan() => {
                    let len = args.len();
                    args.retain(|&j| {
                        if min {
                            bounds[j].lo <= r.hi
                        } else {
                            bounds[j].hi >= r.lo
                        }
                    });
                    changed |= len != args.len();
                    if args.len() == 1 {
                        ids.push(ids[args[0]]);
                        changed = true;
                        continue;
                    }
                }
                _ => {}
            }
            node.remap_inputs(&ids);
            ids.push(self.nodes.len());
            self.nodes.push(node);
        }
        self.remap_roots(&ids);
        changed
    }
}
