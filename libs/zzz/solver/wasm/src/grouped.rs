//! Products of shared per-slot buckets. Ranks always refer to the unfiltered
//! inventory, including when a bucket loses items to a stat limit.
mod prepare;
pub(crate) use prepare::Prepared;

use crate::{Graph, Node, Search, Work};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};

#[derive(Serialize, Deserialize)]
pub struct SetRules {
    /// Set IDs in input order for each of the six disc slots (no engine).
    pub sets: Vec<Vec<usize>>,
    pub fours: Vec<usize>,
    pub pairs: Vec<usize>,
    pub rainbow: bool,
}

#[derive(Clone, Copy, Default, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
pub(crate) struct ListId(usize);

#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
pub(crate) struct GraphId(usize);

#[derive(Clone, Serialize, Deserialize)]
pub(crate) struct Group {
    lists: [ListId; 7],
    pub count: u64,
    pub upper: f64,
    // A stolen subtree references rows in the original normalized group.
    pub subwork: Option<Work>,
    graph: GraphId,
    different: Option<[usize; 2]>,
}

#[derive(Clone, Default, Serialize, Deserialize)]
pub(crate) struct Tables {
    pub lists: Vec<Vec<usize>>,
    sets: Vec<Vec<usize>>,
    pub shared: bool,
    graphs: Vec<Graph>,
    original: Vec<ListId>,
}

impl std::ops::Index<ListId> for Tables {
    type Output = Vec<usize>;

    fn index(&self, id: ListId) -> &Self::Output {
        &self.lists[id.0]
    }
}

impl std::ops::Index<GraphId> for Tables {
    type Output = Graph;

    fn index(&self, id: GraphId) -> &Self::Output {
        &self.graphs[id.0]
    }
}

#[derive(Clone, Serialize, Deserialize)]
pub struct WorkerInit {
    pub(crate) search: Search,
    pub(crate) tables: Tables,
}

impl From<Search> for WorkerInit {
    fn from(search: Search) -> Self {
        Self {
            search,
            tables: Tables::default(),
        }
    }
}

#[derive(Default, Serialize, Deserialize)]
pub struct Assignment {
    pub(crate) cutoff: Option<f64>,
    pub(crate) work: Option<Work>,
    pub(crate) groups: Vec<Group>,
    pub(crate) lists: Vec<(ListId, Vec<usize>)>,
    pub(crate) graphs: Vec<(GraphId, Graph)>,
}

impl From<Work> for Assignment {
    fn from(work: Work) -> Self {
        Self {
            work: Some(work),
            ..Default::default()
        }
    }
}

impl SetRules {
    pub(crate) fn prepare(
        self,
        mut search: Search,
        shared: bool,
        engines: Option<&mut crate::engines::Engines>,
    ) -> Result<(WorkerInit, Assignment, u64), &'static str> {
        if self.sets.len() != 6
            || search.candidates.len() != 7
            || self
                .sets
                .iter()
                .zip(&search.candidates[1..])
                .any(|(s, c)| s.len() != c.len())
        {
            return Err("Invalid disc slots");
        }
        let mut lists = vec![(0..search.candidates[0].len()).collect::<Vec<_>>()];
        let mut all = BTreeSet::new();
        let mut slots = Vec::new();
        for sets in &self.sets {
            let mut slot = BTreeMap::new();
            for (id, &set) in sets.iter().enumerate() {
                all.insert(set);
                let idx = *slot.entry(set).or_insert_with(|| {
                    lists.push(Vec::new());
                    lists.len() - 1
                });
                lists[idx].push(id);
            }
            slots.push(slot);
        }
        let mut groups = Vec::new();
        let mut total = 0u64;
        for &four in &all {
            if !self.fours.is_empty() && !self.fours.contains(&four) {
                continue;
            }
            let free = self.rainbow && (self.pairs.is_empty() || self.pairs.contains(&four));
            let mut same = [0; 7];
            let mut other = [0; 7];
            for i in 1..=6 {
                same[i] = slots[i - 1].get(&four).copied().unwrap_or(usize::MAX);
                if free {
                    other[i] = lists.len();
                    lists.push(
                        self.sets[i - 1]
                            .iter()
                            .enumerate()
                            .filter_map(|(id, &set)| (set != four).then_some(id))
                            .collect(),
                    );
                }
            }
            for a in 1..6 {
                for b in a + 1..=6 {
                    let mut add = |left, right, distinct: bool| -> Result<(), &'static str> {
                        let mut ids = same;
                        ids[a] = left;
                        ids[b] = right;
                        if ids.contains(&usize::MAX) || ids.iter().any(|&i| lists[i].is_empty()) {
                            return Ok(());
                        }
                        let different = distinct.then_some([a, b]);
                        let count =
                            eligible(&ids.map(|i| lists[i].as_slice()), different, &self.sets)?;
                        total = total.checked_add(count).ok_or("Too many combinations")?;
                        if count > 0 {
                            groups.push(Group {
                                lists: ids.map(ListId),
                                count,
                                graph: GraphId(0),
                                upper: f64::INFINITY,
                                subwork: None,
                                different,
                            })
                        }
                        Ok(())
                    };
                    for (&pair, &left) in &slots[a - 1] {
                        if pair == four
                            || (!free && !self.pairs.is_empty() && !self.pairs.contains(&pair))
                        {
                            continue;
                        }
                        if let Some(&right) = slots[b - 1].get(&pair) {
                            add(left, right, false)?
                        }
                    }
                    if free {
                        add(other[a], other[b], true)?;
                        // Only slots after the first four matches may supply
                        // a fifth or sixth. This assigns each build once.
                        let last = (1..=6).rev().find(|&i| i != a && i != b).unwrap();
                        if a > last {
                            add(same[a], other[b], false)?;
                            add(same[a], same[b], false)?
                        }
                        if b > last {
                            add(other[a], same[b], false)?
                        }
                    }
                }
            }
        }
        let mut tables = Tables {
            lists,
            sets: self.sets,
            shared: shared || self.rainbow,
            ..Default::default()
        };
        let assignment = if total == 0 {
            Assignment::default()
        } else {
            let (plan, candidates) = Prepared::new(&mut search, &mut tables, &groups);
            if let Some(engines) = engines {
                if candidates.slots.iter().all(|slot| !slot.is_empty()) {
                    let count = if search.minimum.len() > 1 {
                        plan.per_choice(&mut groups, &tables)?
                    } else {
                        total / search.candidates[0].len() as u64
                    };
                    if count > 0 {
                        engines.bound(&search, &candidates, count);
                    }
                }
                engines.prepared = Some(plan);
                Assignment {
                    groups,
                    ..Default::default()
                }
            } else {
                let mut plan = plan;
                plan.expand(&search, &mut tables, groups, None, search.minimum[0])
            }
        };
        Ok((WorkerInit { search, tables }, assignment, total))
    }
}

fn union(search: &Search, groups: &[Group], lists: &[Vec<usize>]) -> Work {
    let mut seen = vec![false; lists.len()];
    let mut eligible: Vec<_> = search
        .candidates
        .iter()
        .map(|slot| vec![false; slot.len()])
        .collect();
    for group in groups {
        for (i, &ListId(list)) in group.lists.iter().enumerate() {
            if !seen[list] {
                for &id in &lists[list] {
                    eligible[i][id] = true
                }
                seen[list] = true;
            }
        }
    }
    Work {
        slots: eligible
            .into_iter()
            .map(|mask| {
                mask.into_iter()
                    .enumerate()
                    .filter_map(|(i, keep)| keep.then_some(i))
                    .collect()
            })
            .collect(),
    }
}

fn eligible(
    slots: &[&[usize]; 7],
    different: Option<[usize; 2]>,
    sets: &[Vec<usize>],
) -> Result<u64, &'static str> {
    let mut sizes = slots.map(|ids| ids.len() as u64);
    if let Some([a, b]) = different {
        sizes[a] = partners(slots[a], slots[b], &sets[a - 1], &sets[b - 1]).sum();
        sizes[b] = 1;
    }
    sizes
        .into_iter()
        .try_fold(1u64, u64::checked_mul)
        .ok_or("Too many combinations")
}

fn partners<'a>(
    left: &'a [usize],
    right: &[usize],
    a: &'a [usize],
    b: &[usize],
) -> impl Iterator<Item = u64> + 'a {
    let mut counts = BTreeMap::new();
    for &id in right {
        *counts.entry(b[id]).or_insert(0u64) += 1
    }
    let n = right.len() as u64;
    left.iter()
        .map(move |&id| n - counts.get(&a[id]).copied().unwrap_or(0))
}

#[derive(Clone)]
pub(crate) struct Different {
    pub slots: [usize; 2],
    pub sets: [Vec<usize>; 2],
}
impl Different {
    pub fn partners<'a>(&'a self, work: &'a Work) -> impl Iterator<Item = u64> + 'a {
        let [a, b] = self.slots;
        partners(&work.slots[a], &work.slots[b], &self.sets[0], &self.sets[1])
    }
}
impl Work {
    pub(crate) fn legal_count(&self, different: Option<&Different>) -> u64 {
        let Some(pair) = different else {
            return self.count();
        };
        let ordinary: u64 = self
            .slots
            .iter()
            .enumerate()
            .filter(|(i, _)| !pair.slots.contains(i))
            .map(|(_, ids)| ids.len() as u64)
            .product();
        ordinary * pair.partners(self).sum::<u64>()
    }
}

pub(crate) struct GroupWorker {
    pub init: WorkerInit,
    pub pending: Vec<Group>,
    pub active: Option<Group>,
    pub ranks: [ListId; 7],
}

impl GroupWorker {
    pub fn enqueue(&mut self, assignment: Assignment) {
        let tables = &mut self.init.tables;
        for (ListId(id), list) in assignment.lists {
            if id >= tables.lists.len() {
                tables.lists.resize_with(id + 1, Vec::new);
            }
            tables.lists[id] = list;
        }
        for (GraphId(id), graph) in assignment.graphs {
            if id >= tables.graphs.len() {
                tables.graphs.resize_with(id + 1, || Graph {
                    nodes: vec![],
                    roots: vec![],
                });
            }
            tables.graphs[id] = graph;
        }
        self.pending.extend(assignment.groups);
    }

    pub fn activate(&mut self, mut group: Group, search: &mut Search) -> (Work, Option<Different>) {
        self.ranks = group.lists;
        search.graph = self.init.tables[group.graph].clone();
        // The global table may include many set and selector columns
        // already folded away. Keep the hot per-prefix rows compact.
        let mut columns = Vec::new();
        for node in &mut search.graph.nodes {
            if let Node::Read(key) = node {
                columns.push(*key);
                *key = columns.len() - 1;
            }
        }
        let mut slots = Vec::new();
        for (i, &list) in group.lists.iter().enumerate() {
            let ids = &self.init.tables[list];
            let rows = &mut search.candidates[i];
            rows.resize_with(ids.len(), Vec::new);
            for (row, &id) in rows.iter_mut().zip(ids) {
                let input = &self.init.search.candidates[i][id];
                row.clear();
                row.extend(columns.iter().map(|&key| input[key]));
            }
            slots.push((0..ids.len()).collect());
        }
        let different = group.different.map(|indices| Different {
            slots: indices,
            sets: indices.map(|i| {
                self.init.tables[group.lists[i]]
                    .iter()
                    .map(|&id| self.init.tables.sets[i - 1][id])
                    .collect()
            }),
        });
        let mut work = Work { slots };
        if !self.init.tables.shared {
            let tables = &self.init.tables;
            if group.lists.iter().any(|&i| tables.original[i.0] != i) {
                // Pick the first projection before a formerly varying read
                // becomes constant due to global filtering or dominance.
                let original = group
                    .lists
                    .iter()
                    .enumerate()
                    .map(|(slot, &i)| {
                        let ranges = self
                            .init
                            .search
                            .slot_ranges(slot, &tables[tables.original[i.0]]);
                        columns.iter().map(|&key| ranges[key]).collect()
                    })
                    .collect();
                search.graph.fold(&original);
                crate::affine::project(search);
            }
            search.normalize(&mut work);
        }
        // Recreate exactly the donor's basis before narrowing the rows.
        if let Some(subwork) = group.subwork.take() {
            work = subwork;
        }
        self.active = Some(group);
        (work, different)
    }

    pub fn restore(&self, ids: &mut [usize]) {
        for (id, &list) in ids.iter_mut().zip(&self.ranks) {
            *id = self.init.tables[list][*id];
        }
    }
}
