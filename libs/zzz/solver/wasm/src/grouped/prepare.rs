use super::{Assignment, Group, Tables, eligible, union};
use crate::{
    Graph, Node, Search, Work,
    bounds::{Range, SlotRanges},
    dominance::Dominance,
    engines::Choice,
    product::Product,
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

pub(crate) struct Prepared {
    buckets: Vec<Option<Bucket>>,
    global: SlotRanges,
    keys: Vec<usize>,
    plans: Plans,
    initial_lists: usize,
}

impl Prepared {
    pub(super) fn new(search: &mut Search, tables: &mut Tables, groups: &[Group]) -> (Self, Work) {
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
        (
            Self {
                buckets,
                keys,
                plans: Plans {
                    union: global.clone(),
                    ..Default::default()
                },
                global,
                initial_lists: tables.lists.len(),
            },
            candidates,
        )
    }

    /// Compute once for every deferred configuration. Global limits can
    /// empty whole lists or leave a distinct pair without a partner.
    pub(super) fn per_choice(
        &self,
        groups: &mut Vec<Group>,
        tables: &Tables,
    ) -> Result<u64, &'static str> {
        let mut count = 0;
        for group in groups.iter_mut() {
            let mut ids = group
                .lists
                .map(|i| tables.lists[self.buckets[i].as_ref().unwrap().list].as_slice());
            ids[0] = &ids[0][..1];
            group.count = eligible(&ids, group.different, &tables.sets)?;
            count += group.count;
        }
        groups.retain(|group| group.count > 0);
        Ok(count)
    }

    pub(crate) fn expand(
        &mut self,
        search: &Search,
        tables: &mut Tables,
        mut groups: Vec<Group>,
        choice: Option<&Choice>,
        cutoff: f64,
    ) -> Assignment {
        let buckets = &mut self.buckets;
        let cache = &mut self.plans;
        let mut global = self.global.clone();
        let mut base = search.graph.clone();
        if let Some(choice) = choice {
            global[0] = search.slot_ranges(0, &[choice.id]);
            base.specialize(&global);
            let bucket = buckets[0].as_mut().unwrap();
            bucket.ranges.clone_from(&global[0]);
            bucket.list = tables.subset(0, vec![choice.id]);
            cache.counts.clear();
        }

        // The same graph and bucket can occur in thousands of allocations.
        // Anchor once per configuration so their projections can be reused.
        let mut products = HashMap::new();
        let mut slots = global.clone();
        let mut values = Vec::new();
        for group in groups.iter_mut() {
            for (slot, &list) in group.lists.iter().enumerate() {
                slots[slot].copy_from_slice(&buckets[list].as_ref().unwrap().ranges);
            }
            group.graph =
                cache.specialize(&base, &global, &slots, &self.keys, group.different, tables);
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
            if let Some(choice) = choice {
                group.upper = group.upper.min(choice.upper);
            }
            let product = products.entry(group.graph).or_insert_with(|| {
                if !matches!(graph.nodes[graph.roots[0]], Node::Prod(_)) {
                    return None;
                }
                let mut values = vec![Range::UNKNOWN; graph.nodes.len()];
                graph.bounds(&global, &mut values, &Default::default());
                Product::new(graph, &global, &values)
            });
            if let Some(product) = product {
                let ids = group.lists.map(|i| buckets[i].as_ref().unwrap().list);
                let items = ids.map(|i| tables.lists[i].as_slice());
                group.upper = group.upper.min(product.upper(search, &items, Some(&ids)));
            }
            if tables.shared && group.upper < cutoff {
                group.count = 0;
                continue;
            }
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
            )
            .expect("Subsets cannot exceed the validated group count");
        }
        groups.retain(|g| g.count != 0);
        // Workers pop from the end. Before a local projection, these bounds
        // order work only: the final arithmetic can differ by a rounding error.
        groups.sort_by(|a, b| a.upper.total_cmp(&b.upper));
        if !tables.shared {
            for g in &mut groups {
                g.upper = f64::INFINITY
            }
        }
        let mut assignment = Assignment {
            groups,
            ..Default::default()
        };
        if choice.is_some() {
            // A batch can go to any worker, including one that never saw the
            // earlier configurations. Only send the referenced dynamic entries.
            let mut lists = std::collections::BTreeSet::new();
            let mut graphs = std::collections::BTreeSet::new();
            for group in &assignment.groups {
                graphs.insert(group.graph);
                lists.extend(group.lists.into_iter().filter(|&i| i >= self.initial_lists));
            }
            assignment.lists = lists
                .into_iter()
                .map(|i| (i, tables.lists[i].clone()))
                .collect();
            assignment.graphs = graphs
                .into_iter()
                .map(|i| (i, tables.graphs[i].clone()))
                .collect();
        }
        assignment
    }
}

#[derive(Default)]
struct Plans {
    union: SlotRanges,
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
            graph.bounds(&self.union, &mut values, &Default::default());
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
