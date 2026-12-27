use crate::{
    Assignment, Build, Search, Update, Work, WorkerInit,
    bounds::{Range, SlotRanges},
    budget::Budgets,
    cursor::Cursor,
    grouped::{Different, GroupWorker},
    score::Scorer,
};

pub struct WorkerState {
    search: Search,
    groups: Option<GroupWorker>,
    pending: Vec<Work>,
    different: Option<Different>,
    current: Option<Cursor>,
    ids: [Vec<usize>; 4],
    scorer: Scorer,
    bounds: Vec<Range>,
    budgets: Budgets,
    best: Vec<Build>,
    best_changed: bool,
    cutoff: f64,
}

const LEAF: u64 = 131_072;
// Match Game-opt's split threshold after grouping. Specialized graphs and
// compact reads make prefix checks cheaper than repeated subdivision.
const GROUP_LEAF: u64 = 2_000_000;
const PRIORITIZE: u64 = 4_096;

impl WorkerState {
    pub fn init(input: impl Into<WorkerInit>) -> Self {
        let init = input.into();
        let (search, groups) = if init.tables.lists.is_empty() {
            (init.search, None)
        } else {
            let search = Search {
                candidates: vec![vec![]; 7],
                graph: init.search.graph.clone(),
                minimum: init.search.minimum.clone(),
                top_n: init.search.top_n,
                set_keys: vec![],
            };
            (
                search,
                Some(GroupWorker {
                    init,
                    active: None,
                    pending: vec![],
                    ranks: [0; 7],
                }),
            )
        };
        Self {
            ids: std::array::from_fn(|_| vec![0; search.candidates.len()]),
            scorer: Scorer::new(&search.graph),
            bounds: vec![Range::UNKNOWN; search.graph.nodes.len()],
            budgets: Budgets::new(&search),
            cutoff: search.minimum[0],
            search,
            groups,
            pending: vec![],
            current: None,
            different: None,
            best: vec![],
            best_changed: false,
        }
    }

    pub fn add_work(&mut self, assignment: impl Into<Assignment>) {
        let mut assignment = assignment.into();
        if let Some(cutoff) = assignment.cutoff {
            self.raise_cutoff(cutoff);
        }
        if let Some(work) = assignment.work.take()
            && work.legal_count(self.different.as_ref()) > 0
        {
            self.pending.push(work)
        }
        if let Some(groups) = &mut self.groups {
            groups.enqueue(assignment);
        }
    }

    pub fn steal(&mut self) -> Option<Assignment> {
        if let Some(groups) = &mut self.groups {
            let count = groups.pending.len();
            if count > 1 || (count > 0 && (self.current.is_some() || !self.pending.is_empty())) {
                return Some(Assignment {
                    groups: groups.pending.split_off(count / 2),
                    ..Default::default()
                });
            }
        }
        let work = if self.pending.len() > 1 || (self.current.is_some() && !self.pending.is_empty())
        {
            self.pending.remove(0)
        } else {
            self.current.as_mut()?.steal()?
        };
        if let Some(groups) = &self.groups {
            let mut group = groups.active.clone().unwrap();
            group.count = work.legal_count(self.different.as_ref());
            group.subwork = Some(work);
            Some(Assignment {
                groups: vec![group],
                ..Default::default()
            })
        } else {
            Some(work.into())
        }
    }

    pub fn raise_cutoff(&mut self, threshold: f64) {
        if threshold > self.cutoff {
            self.cutoff = threshold;
            let old = self.best.len();
            self.best.retain(|b| b.value >= threshold);
            self.best_changed |= self.best.len() != old;
        }
    }

    /// Probe a candidate while keeping the other slots wide. Split where
    /// fixing a choice most reduces the score interval. Visit promising
    /// choices first, but always read and compare IDs in original slot order.
    fn split(&mut self, mut work: Work, mut ranges: SlotRanges, update: &mut Update) -> usize {
        let search = &self.search;
        let mut order = Vec::new();
        let mut probes = 0;
        let old = work.legal_count(self.different.as_ref());
        let objective = search.graph.roots[0];
        let mut scratch = Vec::new();
        for (i, ids) in work.slots.iter_mut().enumerate() {
            if ids.len() < 2 {
                order.push((i, 0.));
                continue;
            }
            let optimistic = self.bounds[objective].hi;
            let mut mean = 0.;
            let mut spread = 0.;
            scratch.clear();
            ids.retain(|&id| {
                for (v, &x) in ranges[i].iter_mut().zip(&search.candidates[i][id]) {
                    *v = Range::point(x)
                }
                probes += 1;
                search
                    .graph
                    .bounds(&ranges, &mut self.bounds, &self.budgets);
                if !search.feasible(&self.bounds, self.cutoff) {
                    return false;
                }
                let score = self.bounds[objective].hi;
                let delta = score - mean;
                mean += delta / ((scratch.len() + 1) as f64);
                spread += delta * (score - mean);
                scratch.push((id, score));
                true
            });
            if ids.is_empty() {
                update.skipped += old;
                return probes;
            }
            ranges[i] = search.slot_ranges(i, ids);
            scratch.sort_unstable_by(|a, b| b.1.total_cmp(&a.1).then(a.0.cmp(&b.0)));
            for (id, &(rank, _)) in ids.iter_mut().zip(&scratch) {
                *id = rank
            }
            if self.groups.is_some() {
                // In a set bucket the best stats can belong to different
                // discs. Fixing that slot can tighten the bound even if
                // all its candidate scores have very little variance.
                search
                    .graph
                    .bounds(&ranges, &mut self.bounds, &self.budgets);
                order.push((i, (optimistic - mean).max(0.)));
            } else {
                order.push((i, (spread / ids.len() as f64).max(0.)));
            }
        }
        let count = work.legal_count(self.different.as_ref());
        update.skipped += old - count;
        if count == 0 {
            return probes;
        }
        order.sort_unstable_by(|&(a, x), &(b, y)| {
            y.total_cmp(&x)
                .then(work.slots[b].len().cmp(&work.slots[a].len()))
        });
        let leaf = if self.groups.is_some() {
            GROUP_LEAF
        } else {
            LEAF
        };
        if count <= leaf {
            order.sort_by_key(|&(i, _)| work.slots[i].len() > 1);
            self.current = Some(Cursor::new(
                self.different.clone(),
                work,
                ranges,
                order.into_iter().map(|(i, _)| i).collect(),
                &self.search,
                &mut self.bounds,
                &self.budgets,
            ));
        } else {
            let slot = order[0].0;
            let size = work.slots[slot].len().div_ceil(4);
            for chunk in work.slots[slot].chunks(size).rev() {
                let mut child = work.clone();
                child.slots[slot] = chunk.to_vec();
                self.pending.push(child);
            }
        }
        probes
    }

    fn open(&mut self, mut work: Work, update: &mut Update) -> usize {
        let mut ranges = self.search.ranges(&work);
        self.search
            .graph
            .bounds(&ranges, &mut self.bounds, &self.budgets);
        let count = work.legal_count(self.different.as_ref());
        if count == 0 || !self.search.feasible(&self.bounds, self.cutoff) {
            update.skipped += count;
            return 1;
        }
        // Ordinary set groups choose an affine basis after assignment.
        // Confirm product pruning here against that exact scoring graph.
        if self.cutoff.is_finite()
            && self.groups.as_ref().is_some_and(|g| !g.init.tables.shared)
            && let Some(mut product) =
                crate::product::Product::new(&self.search.graph, &ranges, &self.bounds)
        {
            let slots: Vec<_> = work.slots.iter().map(Vec::as_slice).collect();
            if product.upper(&self.search, &slots, None) < self.cutoff {
                update.skipped += count;
                return 1;
            }
        }
        // JS insertion with NaN depends on traversal order, not a total
        // sort. Keep lexicographic enumeration when the score may be NaN.
        if self.bounds[self.search.graph.roots[0]].hi.is_nan() {
            self.current = Some(Cursor::new(
                self.different.clone(),
                work,
                ranges,
                (0..self.search.candidates.len()).collect(),
                &self.search,
                &mut self.bounds,
                &self.budgets,
            ));
            return 1;
        }
        if count >= PRIORITIZE
            && self.search.prune_dominated(
                &mut work,
                &self.bounds,
                self.different.as_ref().map(|p| p.slots),
            )
        {
            update.skipped += count - work.legal_count(self.different.as_ref());
            ranges = self.search.ranges(&work);
        }
        if work.legal_count(self.different.as_ref()) >= PRIORITIZE {
            return self.split(work, ranges, update);
        }
        let mut order: Vec<_> = (0..work.slots.len()).collect();
        order.sort_by_key(|&i| work.slots[i].len() > 1);
        self.current = Some(Cursor::new(
            self.different.clone(),
            work,
            ranges,
            order,
            &self.search,
            &mut self.bounds,
            &self.budgets,
        ));
        1
    }

    fn record(&mut self, lane: usize, value: f64) -> bool {
        let n = self.search.top_n;
        if value < self.cutoff {
            return false;
        }
        let mut rank = self.best.len();
        if rank == n {
            let last = &self.best[n - 1];
            if last.value == value && last.ids <= self.ids[lane] {
                return false;
            }
            rank -= 1;
        }
        while rank > 0 {
            let b = &self.best[rank - 1];
            if b.value < value || (b.value == value && b.ids > self.ids[lane]) {
                rank -= 1
            } else {
                break;
            }
        }
        self.best.insert(
            rank,
            Build {
                value,
                ids: self.ids[lane].clone(),
            },
        );
        self.best.truncate(n);
        if self.best.len() == n {
            self.cutoff = self.best[n - 1].value
        }
        true
    }

    /// Bound both scoring and subdivision. A large number of discarded
    /// products must yield too, even if no build reaches the evaluator.
    pub fn step_slice(&mut self, budget: usize) -> Update {
        let mut update = Update::default();
        self.advance(budget, &mut update);
        self.report(&mut update);
        update
    }

    pub(crate) fn report(&mut self, update: &mut Update) {
        update.builds = std::mem::take(&mut self.best_changed).then(|| self.best.clone());
    }

    pub(crate) fn advance(&mut self, mut budget: usize, update: &mut Update) {
        while budget > 0 {
            if self.current.is_none() {
                let work = if let Some(work) = self.pending.pop() {
                    work
                } else if let Some(groups) = &mut self.groups
                    && let Some(group) = groups.pending.pop()
                {
                    if group.upper < self.cutoff {
                        update.skipped += group.count;
                        budget -= 1;
                        continue;
                    }
                    let count = group.count;
                    let (work, different) = groups.activate(group, &mut self.search);
                    self.different = different;
                    let remaining = work.legal_count(self.different.as_ref());
                    update.skipped += count - remaining;
                    if remaining == 0 {
                        budget -= 1;
                        continue;
                    }
                    self.bounds
                        .resize(self.search.graph.nodes.len(), Range::UNKNOWN);
                    self.scorer = Scorer::new(&self.search.graph);
                    work
                } else {
                    break;
                };
                let cost = self.open(work, update);
                if self.current.is_none() {
                    budget = budget.saturating_sub(cost);
                    continue;
                }
            }
            let mut size = 0;
            while size < 4 && budget > 0 {
                let Some(cursor) = &mut self.current else {
                    break;
                };
                let skipped = cursor.next(
                    &self.search,
                    self.cutoff,
                    &self.budgets,
                    &mut self.bounds,
                    &mut self.ids[size],
                );
                if skipped == 0 {
                    size += 1
                } else {
                    update.skipped += skipped
                }
                budget -= 1;
                if cursor.remaining == 0 {
                    self.current = None;
                }
            }
            if size == 0 {
                continue;
            }
            // Group-local rows can change between batches. The unused lanes
            // must also refer to valid rows of the current group.
            if self.groups.is_some() {
                for lane in &mut self.ids[size..] {
                    lane.fill(0)
                }
            }
            let results = self.scorer.evaluate(&self.search, &self.ids);

            update.computed += size as u64;
            for (lane, result) in results.into_iter().take(size).enumerate() {
                if let Some(value) = result {
                    if let Some(groups) = &self.groups {
                        groups.restore(&mut self.ids[lane]);
                    }
                    self.best_changed |= self.record(lane, value)
                } else {
                    update.failed += 1
                }
            }
        }
        update.idle = self.current.is_none()
            && self.pending.is_empty()
            && self.groups.as_ref().is_none_or(|g| g.pending.is_empty());
    }
}
