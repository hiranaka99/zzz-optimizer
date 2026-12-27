//! Evaluate the DAG once per four builds. Each lane is independent, with
//! no horizontal reductions or fused operations that could change rounding.
use crate::{Graph, Literal, Node, Search};

#[cfg(target_arch = "wasm32")]
use core::arch::wasm32::*;
#[derive(Clone, Copy)]
struct Quad([f64; 4]);

macro_rules! binary {
    ($name:ident,$wasm:ident,$native:expr) => {
        #[inline]
        fn $name(self, rhs: Self) -> Self {
            #[cfg(target_arch = "wasm32")]
            {
                let [a, b, c, d] = self.0;
                let [e, f, g, h] = rhs.0;
                let x = $wasm(f64x2(a, b), f64x2(e, f));
                let y = $wasm(f64x2(c, d), f64x2(g, h));
                Self([
                    f64x2_extract_lane::<0>(x),
                    f64x2_extract_lane::<1>(x),
                    f64x2_extract_lane::<0>(y),
                    f64x2_extract_lane::<1>(y),
                ])
            }
            #[cfg(not(target_arch = "wasm32"))]
            Self(std::array::from_fn(|i| ($native)(self.0[i], rhs.0[i])))
        }
    };
}

impl Quad {
    binary!(add, f64x2_add, |a, b| a + b);
    binary!(mul, f64x2_mul, |a, b| a * b);
    binary!(div, f64x2_div, |a, b| a / b);
    binary!(min, f64x2_min, crate::graph::js_min);
    binary!(max, f64x2_max, crate::graph::js_max);
}

pub(crate) struct Scorer {
    values: Vec<Quad>,
    // Only string and table graphs need JS types in addition to numeric
    // values. Numeric graphs use the SIMD registers alone.
    literals: Vec<[Literal; 4]>,
}

impl Scorer {
    pub fn new(graph: &Graph) -> Self {
        let typed = graph.nodes.iter().any(|n| {
            matches!(
                n,
                Node::Subscript(..) | Node::Text(_) | Node::Lookup(..) | Node::Undefined
            )
        });
        Self {
            values: vec![Quad([0.; 4]); graph.nodes.len()],
            literals: if typed {
                vec![[Literal::Undefined; 4]; graph.nodes.len()]
            } else {
                vec![]
            },
        }
    }

    pub fn evaluate(&mut self, search: &Search, ids: &[Vec<usize>; 4]) -> [Option<f64>; 4] {
        let v = &mut self.values;
        let typed = &mut self.literals;
        let graph = &search.graph;
        for (i, node) in graph.nodes.iter().enumerate() {
            let value = match node {
                Node::Const(x) => Quad([*x; 4]),
                Node::Read(k) => {
                    let mut sum = Quad([0.; 4]);
                    for (s, slot) in search.candidates.iter().enumerate() {
                        let first = ids[0][s];
                        let x = slot[first][*k];
                        let terms =
                            if ids[1][s] == first && ids[2][s] == first && ids[3][s] == first {
                                [x; 4]
                            } else {
                                [
                                    x,
                                    slot[ids[1][s]][*k],
                                    slot[ids[2][s]][*k],
                                    slot[ids[3][s]][*k],
                                ]
                            };
                        sum = sum.add(Quad(terms))
                    }
                    sum
                }
                Node::Sum(args) => args
                    .iter()
                    .map(|&j| v[j])
                    .reduce(Quad::add)
                    .unwrap_or(Quad([0.; 4])),
                Node::Prod(args) => args
                    .iter()
                    .map(|&j| v[j])
                    .reduce(Quad::mul)
                    .unwrap_or(Quad([1.; 4])),
                Node::Min(args) => args
                    .iter()
                    .map(|&j| v[j])
                    .reduce(Quad::min)
                    .unwrap_or(Quad([f64::INFINITY; 4])),
                Node::Max(args) => args
                    .iter()
                    .map(|&j| v[j])
                    .reduce(Quad::max)
                    .unwrap_or(Quad([f64::NEG_INFINITY; 4])),
                Node::SumFrac([x, c]) => v[*x].div(v[*x].add(v[*c])),
                Node::Threshold([x, y, a, b]) if typed.is_empty() => {
                    Quad(std::array::from_fn(|l| {
                        if v[*x].0[l] >= v[*y].0[l] {
                            v[*a].0[l]
                        } else {
                            v[*b].0[l]
                        }
                    }))
                }
                Node::Match([x, y, a, b]) if typed.is_empty() => Quad(std::array::from_fn(|l| {
                    if v[*x].0[l] == v[*y].0[l] {
                        v[*a].0[l]
                    } else {
                        v[*b].0[l]
                    }
                })),
                _ => {
                    let result = std::array::from_fn(|l| match node {
                        Node::Text(id) => Literal::Text(*id),
                        Node::Undefined => Literal::Undefined,
                        Node::Threshold([x, y, a, b]) => {
                            typed[if v[*x].0[l] >= v[*y].0[l] { *a } else { *b }][l]
                        }
                        Node::Match([x, y, a, b]) => {
                            typed[if typed[*x][l] == typed[*y][l] { *a } else { *b }][l]
                        }
                        Node::Subscript([x], table) => Literal::subscript(table, v[*x].0[l]),
                        Node::Lookup(args, keys) => typed[args[typed[args[0]][l].arm(keys)]][l],
                        _ => unreachable!(),
                    });
                    typed[i] = result;
                    v[i] = Quad(result.map(Literal::number));
                    continue;
                }
            };
            v[i] = value;
            if !typed.is_empty() {
                typed[i] = value.0.map(Literal::Number)
            }
        }
        let mut results = v[graph.roots[0]].0.map(Some);
        for (&root, &minimum) in graph.roots.iter().zip(&search.minimum).skip(1) {
            for (out, value) in results.iter_mut().zip(v[root].0) {
                if minimum > value {
                    *out = None
                }
            }
        }
        results
    }
}
