//! A replacement must be no worse for the objective and every constraint.
//! Require an earlier original rank too: rounding and caps can erase a gain.
use crate::{Graph, Node, Search, Work, bounds::Range};

const UP: u8 = 1;
const DOWN: u8 = 2;
const BOTH: u8 = UP | DOWN;

fn reverse(dir: u8) -> u8 {
    match dir {
        UP => DOWN,
        DOWN => UP,
        _ => dir,
    }
}

#[derive(Clone, PartialEq, Eq, Hash)]
pub(crate) struct Dominance(Vec<(usize, u8)>);

impl Graph {
    pub(crate) fn dominance(&self, ranges: &[Range], width: usize) -> Dominance {
        let mut columns = vec![0; width];
        let mut directions = vec![0; self.nodes.len()];
        for &root in &self.roots {
            directions[root] = UP
        }
        for (i, node) in self.nodes.iter().enumerate().rev() {
            let mut dir = directions[i];
            if dir == 0 {
                continue;
            }
            if !ranges[i].lo.is_finite() || !ranges[i].hi.is_finite() {
                dir = BOTH
            }
            match node {
                Node::Read(k) => columns[*k] |= dir,
                Node::Sum(args) | Node::Min(args) | Node::Max(args) => {
                    for &arg in args {
                        directions[arg] |= dir
                    }
                }
                Node::Prod(args) => {
                    for (j, &arg) in args.iter().enumerate() {
                        let mut sign = dir;
                        for (k, &other) in args.iter().enumerate() {
                            if j == k || ranges[other].lo >= 0. {
                                continue;
                            }
                            sign = if ranges[other].hi <= 0. {
                                reverse(sign)
                            } else {
                                BOTH
                            };
                        }
                        directions[arg] |= sign;
                    }
                }
                Node::Threshold([x, y, a, b]) => {
                    directions[*a] |= dir;
                    directions[*b] |= dir;
                    let branch = if ranges[*a].lo >= ranges[*b].hi {
                        dir
                    } else if ranges[*a].hi <= ranges[*b].lo {
                        reverse(dir)
                    } else {
                        BOTH
                    };
                    directions[*x] |= branch;
                    directions[*y] |= reverse(branch);
                }
                Node::SumFrac([x, c]) => {
                    // x occurs twice. Rounding in x+c precludes assuming
                    // monotonicity in x, even with a positive constant.
                    directions[*x] |= BOTH;
                    directions[*c] |= if ranges[*x].lo >= 0. {
                        reverse(dir)
                    } else if ranges[*x].hi <= 0. {
                        dir
                    } else {
                        BOTH
                    };
                }
                _ => {
                    for &arg in node.inputs() {
                        directions[arg] |= BOTH
                    }
                }
            }
        }
        Dominance(
            columns
                .into_iter()
                .enumerate()
                .filter(|(_, dir)| *dir != 0)
                .collect(),
        )
    }
}

impl Dominance {
    /// Apply only to a bucket whose items can legally replace each other.
    pub(crate) fn prune(&self, slot: &mut Vec<usize>, rows: &[Vec<f64>], top_n: usize) -> bool {
        if slot.len() <= top_n {
            return false;
        }
        slot.sort_unstable();
        let mut kept = 0;
        for i in 0..slot.len() {
            let id = slot[i];
            let mut needed = top_n;
            let item = &rows[id];
            for (j, &other) in slot[..kept].iter().enumerate() {
                if kept - j < needed {
                    break;
                }
                let candidate = &rows[other];
                if self.0.iter().all(|&(key, dir)| match dir {
                    UP => candidate[key] >= item[key],
                    DOWN => candidate[key] <= item[key],
                    _ => candidate[key].to_bits() == item[key].to_bits(),
                }) {
                    needed -= 1;
                    if needed == 0 {
                        break;
                    }
                }
            }
            if needed > 0 {
                slot[kept] = id;
                kept += 1
            }
        }
        let changed = kept != slot.len();
        slot.truncate(kept);
        changed
    }
}

impl Search {
    pub(crate) fn prune_dominated(
        &self,
        work: &mut Work,
        values: &[Range],
        different: Option<[usize; 2]>,
    ) -> bool {
        if !values[self.graph.roots[0]].lo.is_finite()
            || work.slots.iter().all(|s| s.len() <= self.top_n)
        {
            return false;
        }
        let proof = self.graph.dominance(values, self.candidates[0][0].len());
        let mut changed = false;
        for (i, slot) in work.slots.iter_mut().enumerate() {
            if different.is_some_and(|pair| pair.contains(&i)) {
                continue;
            }
            changed |= proof.prune(slot, &self.candidates[i], self.top_n);
        }
        changed
    }
}
