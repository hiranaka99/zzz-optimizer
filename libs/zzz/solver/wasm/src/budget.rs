//! Sum upper bounds for mutually exclusive set columns. Ordinary terms
//! remain in their original positions, including projected reads.
use crate::{Node, Search, bounds::Range, graph::js_max};

#[derive(Default)]
pub(crate) struct Budgets(Vec<Option<SumBudget>>);

struct SumBudget {
    costs: Vec<u8>,
    pairs_with_four: usize,
}

impl Budgets {
    pub fn new(search: &Search) -> Self {
        let keys = &search.set_keys;
        if keys.is_empty() {
            return Self::default();
        }
        // Validate the relaxation once, also for generic native callers.
        let mut slots = 0;
        for slot in &search.candidates {
            let mut active = false;
            for row in slot {
                let mut found = false;
                for &k in keys {
                    match row.get(k) {
                        Some(0.) => {}
                        Some(1.) if !found => {
                            found = true;
                            active = true
                        }
                        _ => return Self::default(),
                    }
                }
            }
            slots += usize::from(active);
        }
        if slots > 6 {
            return Self::default();
        }
        let nodes = &search.graph.nodes;
        Self(
            nodes
                .iter()
                .map(|n| {
                    let Node::Sum(args) = n else { return None };
                    let mut pairs = Vec::new();
                    let mut fours = Vec::new();
                    let costs = args
                        .iter()
                        .map(|&j| {
                            let Node::Threshold([x, y, _, off]) = nodes[j] else {
                                return 0;
                            };
                            let (Node::Read(k), Node::Const(limit), Node::Const(0.)) =
                                (&nodes[x], &nodes[y], &nodes[off])
                            else {
                                return 0;
                            };
                            if !keys.contains(k) {
                                return 0;
                            }
                            let seen = match *limit {
                                2. => &mut pairs,
                                4. => &mut fours,
                                _ => return 0,
                            };
                            // Charge a repeated gate at most once.
                            if seen.contains(k) {
                                return 0;
                            }
                            seen.push(*k);
                            *limit as u8
                        })
                        .collect();
                    let pairs_with_four = if fours.iter().any(|k| pairs.contains(k)) {
                        2
                    } else {
                        1
                    };
                    if fours.len() <= 1
                        && pairs.len() <= if fours.is_empty() { 3 } else { pairs_with_four }
                    {
                        return None;
                    }
                    Some(SumBudget {
                        costs,
                        pairs_with_four,
                    })
                })
                .collect(),
        )
    }

    pub fn upper(&self, i: usize, args: &[usize], values: &[Range], plain: f64) -> f64 {
        let Some(Some(plan)) = self.0.get(i) else {
            return plain;
        };
        if !plain.is_finite() {
            return plain;
        }
        // Row 0 has at most three pairs. Row 1 permits a four, plus
        // one pair and possibly the pair contained within that four.
        let mut rows = [[0.; 4]; 2];
        for (&arg, &cost) in args.iter().zip(&plan.costs) {
            let v = values[arg].hi;
            if cost == 4 {
                for j in 0..=plan.pairs_with_four {
                    rows[1][j] = js_max(rows[1][j], rows[0][j] + v);
                }
            } else {
                for row in &mut rows {
                    if cost == 2 {
                        for j in (1..4).rev() {
                            row[j] = js_max(row[j], row[j - 1] + v)
                        }
                    } else {
                        for x in row {
                            *x += v
                        }
                    }
                }
            }
        }
        plain.min(js_max(rows[0][3], rows[1][plan.pairs_with_four]))
    }
}
