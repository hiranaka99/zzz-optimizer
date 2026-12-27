use super::{Group, Tables, eligible, union};
use crate::{
    Graph, Node, Search,
    bounds::{Range, SlotRanges},
    dominance::Dominance,
};
use std::collections::HashMap;

/// A bucket may participate in many groups with different active stats.
struct Bucket {
    list: usize,
    ranges: Vec<Range>,
    pruned: HashMap<Dominance, usize>,
}

impl Tables {
    fn subset(&mut self, list: usize, kept: Vec<usize>) -> usize {
        if kept.len() == self.lists[list].len() {
            return list;
        }
        self.original.push(self.original[list]);
        self.lists.push(kept);
        self.lists.len() - 1
    }
}

pub(super) fn prepare(
    search: &mut Search,
    tables: &mut Tables,
    groups: &mut Vec<Group>,
) -> Result<(), &'static str> {
    let mut candidates = union(search, groups, &tables.lists);
    if tables.shared {
        search.normalize_shared(&candidates);
    }
    let global = search.ranges(&candidates);
    search.graph.specialize(&global);
    if search.minimum.len() > 1 {
        search.filter(&mut candidates, &mut global.clone(), f64::NEG_INFINITY);
    }
    let mut buckets: Vec<Option<Bucket>> = (0..tables.lists.len()).map(|_| None).collect();
    tables.original = (0..tables.lists.len()).collect();
    for group in groups.iter() {
        for (slot, &list) in group.lists.iter().enumerate() {
            buckets[list].get_or_insert_with(|| {
                let ids = &tables.lists[list];
                let kept = ids
                    .iter()
                    .copied()
                    .filter(|id| candidates.slots[slot].binary_search(id).is_ok())
                    .collect();
                let ranges = search.slot_ranges(slot, ids);
                let list = tables.subset(list, kept);
                Bucket {
                    list,
                    ranges,
                    pruned: HashMap::new(),
                }
            });
        }
    }
    let keys = search
        .set_keys
        .iter()
        .copied()
        .filter(|&key| {
            search
                .graph
                .nodes
                .iter()
                .any(|n| matches!(n, Node::Read(k) if *k == key))
        })
        .collect::<Vec<_>>();
    let mut cache = Plans::default();
    let mut slots = global.clone();
    let mut values = Vec::new();
    for group in groups.iter_mut() {
        for (slot, &list) in group.lists.iter().enumerate() {
            slots[slot].copy_from_slice(&buckets[list].as_ref().unwrap().ranges);
        }
        group.graph = cache.specialize(
            &search.graph,
            &global,
            &slots,
            &keys,
            group.different,
            tables,
        );
        let graph = &tables.graphs[group.graph];
        values.resize(graph.nodes.len(), Range::UNKNOWN);
        graph.bounds(&slots, &mut values, &Default::default());
        let score = values[graph.roots[0]];
        if graph
            .roots
            .iter()
            .zip(&search.minimum)
            .skip(1)
            .any(|(&id, &min)| values[id].hi < min)
        {
            group.count = 0;
            continue;
        }
        group.upper = if score.hi.is_nan() {
            f64::INFINITY
        } else {
            score.hi
        };
        for (slot, list) in group.lists.iter_mut().enumerate() {
            let bucket = buckets[*list].as_mut().unwrap();
            *list = bucket.list;
            if group.different.is_some_and(|pair| pair.contains(&slot))
                || tables.lists[*list].len() <= search.top_n
            {
                continue;
            }
            if let Some(proof) = &cache.proofs[group.graph] {
                if let Some(&cached) = bucket.pruned.get(proof) {
                    *list = cached;
                } else {
                    let mut kept = tables.lists[bucket.list].clone();
                    proof.prune(&mut kept, &search.candidates[slot], search.top_n);
                    *list = tables.subset(bucket.list, kept);
                    bucket.pruned.insert(proof.clone(), *list);
                }
            }
        }
        group.count = eligible(
            &group.lists.map(|id| tables.lists[id].as_slice()),
            group.different,
            &tables.sets,
        )?;
    }
    groups.retain(|g| g.count != 0);
    // Workers pop from the end. Before a local projection, these bounds
    // order work only: the final arithmetic can differ by a rounding error.
    groups.sort_by(|a, b| a.upper.total_cmp(&b.upper));
    if !tables.shared {
        for g in groups {
            g.upper = f64::INFINITY
        }
    }
    Ok(())
}

#[derive(Default)]
struct Plans {
    counts: HashMap<Vec<(u8, u8)>, usize>,
    graphs: HashMap<Vec<u8>, usize>,
    proofs: Vec<Option<Dominance>>,
}
impl Plans {
    fn specialize(
        &mut self,
        base: &Graph,
        global: &SlotRanges,
        slots: &SlotRanges,
        keys: &[usize],
        different: Option<[usize; 2]>,
        tables: &mut Tables,
    ) -> usize {
        // A set can contribute at most once across a distinct pair, even
        // when both lists contain it. Keep ordinary stats wide so the same
        // proof applies to every allocation with these count endpoints.
        let mut counts = Vec::with_capacity(keys.len());
        for &key in keys {
            let mut lo = 0;
            let mut hi = 0;
            for slot in slots {
                lo += slot[key].lo as u8;
                hi += slot[key].hi as u8;
            }
            if let Some([a, b]) = different
                && slots[a][key].hi == 1.
                && slots[b][key].hi == 1.
            {
                hi -= 1
            }
            counts.push((lo, hi));
        }
        if let Some(&id) = self.counts.get(&counts) {
            return id;
        }
        let mut graph = base.clone();
        if !keys.is_empty() {
            let mut local = global.clone();
            for (&key, &(lo, hi)) in keys.iter().zip(&counts) {
                for slot in &mut local {
                    slot[key] = Range::point(0.)
                }
                local[0][key] = Range {
                    lo: lo as f64,
                    hi: hi as f64,
                };
            }
            graph.specialize(&local);
        }
        // Different counts can fold to the same branches. Include the
        // exact constant bits, operand order and lookup tables in identity.
        let key = postcard::to_allocvec(&graph).unwrap();
        let id = *self.graphs.entry(key).or_insert_with(|| {
            let mut values = vec![Range::UNKNOWN; graph.nodes.len()];
            graph.bounds(global, &mut values, &Default::default());
            self.proofs.push(
                values[graph.roots[0]]
                    .lo
                    .is_finite()
                    .then(|| graph.dominance(&values, global[0].len())),
            );
            tables.graphs.push(graph);
            tables.graphs.len() - 1
        });
        self.counts.insert(counts, id);
        id
    }
}
