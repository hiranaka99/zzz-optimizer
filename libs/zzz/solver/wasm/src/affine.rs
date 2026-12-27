//! As in Pando's reaffine, multiply each candidate before summing the
//! slots. Applying the same factor to a completed build can round differently.
use crate::{Node, Search};

#[derive(Clone, Default)]
struct Weight {
    offset: f64,
    // Preserve insertion order: column identity does not determine sum order.
    terms: Vec<(usize, f64)>,
}

impl Weight {
    fn from_node(node: &Node, weights: &[Option<Self>]) -> Option<Self> {
        match node {
            Node::Read(key) => Some(Self {
                offset: 0.,
                terms: vec![(*key, 1.)],
            }),
            Node::Const(x) => Some(Self {
                offset: *x,
                terms: vec![],
            }),
            Node::Sum(args) => {
                let mut sum = Self::default();
                for &i in args {
                    let term = weights[i].as_ref()?;
                    sum.offset += term.offset;
                    for &(key, scale) in &term.terms {
                        if let Some((_, value)) = sum.terms.iter_mut().find(|(k, _)| *k == key) {
                            *value += scale;
                        } else {
                            sum.terms.push((key, scale));
                        }
                    }
                }
                Some(sum)
            }
            Node::Prod(args) => {
                let mut variable = None;
                let mut factor = 1.;
                for &i in args {
                    let term = weights[i].as_ref()?;
                    if term.terms.is_empty() {
                        factor *= term.offset;
                    } else if variable.replace(term).is_some() {
                        return None;
                    }
                }
                // Distributing infinity across a zero offset (or an empty
                // slot) introduces NaN even for a nonzero completed read.
                if !factor.is_finite() {
                    return None;
                }
                let mut result = variable?.clone();
                result.offset *= factor;
                for (_, value) in &mut result.terms {
                    *value *= factor;
                }
                Some(result)
            }
            _ => None,
        }
    }
}

pub(crate) fn project(search: &mut Search) -> bool {
    let graph = &mut search.graph;
    let mut weights = Vec::with_capacity(graph.nodes.len());
    for node in &graph.nodes {
        weights.push(Weight::from_node(node, &weights));
    }
    // Only the maximal linear expressions need projected columns.
    let mut needed = vec![false; graph.nodes.len()];
    for &root in &graph.roots {
        needed[root] = true;
    }
    for i in (0..graph.nodes.len()).rev() {
        if needed[i] && weights[i].is_none() {
            for &arg in graph.nodes[i].inputs() {
                needed[arg] = true;
            }
        }
    }
    let changed = graph.nodes.iter().enumerate().any(|(i, node)| {
        if !needed[i] || weights[i].as_ref().is_none_or(|w| w.terms.is_empty()) {
            return false;
        }
        match node {
            Node::Read(_) => false,
            Node::Sum(args) if args.len() == 2 => !matches!(
                (&graph.nodes[args[0]], &graph.nodes[args[1]]),
                (Node::Read(_), Node::Const(_)) | (Node::Const(_), Node::Read(_))
            ),
            _ => true,
        }
    });
    // Even swapping Read + Const changes rounding after flattening.
    if !changed {
        return false;
    }
    let mut columns = std::collections::HashMap::new();
    let mut ids = vec![0; graph.nodes.len()];
    for (i, mut node) in std::mem::take(&mut graph.nodes).into_iter().enumerate() {
        if !needed[i] {
            continue;
        }
        if let Some(weight) = &weights[i] {
            node = if weight.terms.is_empty() {
                Node::Const(weight.offset)
            } else {
                let column = match weight.terms.as_slice() {
                    [(key, 1.)] => *key,
                    terms => {
                        // Only the identity is sorted. The first occurrence
                        // determines addition order for every matching column.
                        let mut key: Vec<_> =
                            terms.iter().map(|&(k, x)| (k, x.to_bits())).collect();
                        key.sort_unstable();
                        *columns.entry(key).or_insert_with(|| {
                            let column = search.candidates[0][0].len();
                            for c in search.candidates.iter_mut().flatten() {
                                c.push(
                                    terms
                                        .iter()
                                        .fold(0., |sum, &(key, scale)| sum + c[key] * scale),
                                );
                            }
                            column
                        })
                    }
                };
                if weight.offset == 0. {
                    Node::Read(column)
                } else {
                    let start = graph.nodes.len();
                    graph
                        .nodes
                        .extend([Node::Const(weight.offset), Node::Read(column)]);
                    Node::Sum(vec![start, start + 1])
                }
            };
        } else {
            node.remap_inputs(&ids);
        }
        ids[i] = graph.nodes.len();
        graph.nodes.push(node);
    }
    graph.remap_roots(&ids);
    true
}
