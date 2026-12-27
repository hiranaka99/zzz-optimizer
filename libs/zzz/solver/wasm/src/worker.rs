use crate::{
    Build, Search, Update, Work,
    bounds::{Range, SlotRanges},
    budget::Budgets,
    cursor::Cursor,
    score::Scorer,
};

pub struct WorkerState {
    search: Search,
    pending: Vec<Work>,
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
const PRIORITIZE: u64 = 4_096;

impl WorkerState {
    pub fn init(search: Search) -> Self {
        Self {
            ids: std::array::from_fn(|_| vec![0; search.candidates.len()]),
            scorer: Scorer::new(&search.graph),
            bounds: vec![Range::UNKNOWN; search.graph.nodes.len()],
            budgets: Budgets::new(&search),
            cutoff: search.minimum[0],
            search,
            pending: vec![],
            current: None,
            best: vec![],
            best_changed: false,
        }
    }

    pub fn add_work(&mut self, work: Work) {
        if work.count() > 0 {
            self.pending.push(work)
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
        let old = work.count();
        let objective = search.graph.roots[0];
        let mut scratch = Vec::new();
        for (i, ids) in work.slots.iter_mut().enumerate() {
            if ids.len() < 2 {
                order.push((i, 0.));
                continue;
            }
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
            order.push((i, (spread / ids.len() as f64).max(0.)));
        }
        let count = work.count();
        update.skipped += old - count;
        order.sort_unstable_by(|&(a, x), &(b, y)| {
            y.total_cmp(&x)
                .then(work.slots[b].len().cmp(&work.slots[a].len()))
        });
        if count <= LEAF {
            order.sort_by_key(|&(i, _)| work.slots[i].len() > 1);
            self.current = Some(Cursor::new(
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
        let count = work.count();
        if !self.search.feasible(&self.bounds, self.cutoff) {
            update.skipped += count;
            return 1;
        }
        // JS insertion with NaN depends on traversal order, not a total
        // sort. Keep lexicographic enumeration when the score may be NaN.
        if self.bounds[self.search.graph.roots[0]].hi.is_nan() {
            self.current = Some(Cursor::new(
                work,
                ranges,
                (0..self.search.candidates.len()).collect(),
                &self.search,
                &mut self.bounds,
                &self.budgets,
            ));
            return 1;
        }
        if count >= PRIORITIZE && self.search.prune_dominated(&mut work, &self.bounds) {
            update.skipped += count - work.count();
            ranges = self.search.ranges(&work);
        }
        if work.count() >= PRIORITIZE {
            return self.split(work, ranges, update);
        }
        let mut order: Vec<_> = (0..work.slots.len()).collect();
        order.sort_by_key(|&i| work.slots[i].len() > 1);
        self.current = Some(Cursor::new(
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
    pub fn step_slice(&mut self, mut budget: usize) -> Update {
        let mut update = Update::default();
        let mut changed = std::mem::take(&mut self.best_changed);
        while budget > 0 {
            if self.current.is_none() {
                let Some(work) = self.pending.pop() else {
                    break;
                };
                let cost = self.open(work, &mut update);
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
            // Unused lanes contain valid previous IDs. Never rank or charge
            // them, even at a slice boundary smaller than a full batch.
            let results = self.scorer.evaluate(&self.search, &self.ids);

            update.computed += size as u64;
            for (lane, result) in results.into_iter().take(size).enumerate() {
                if let Some(value) = result {
                    changed |= self.record(lane, value)
                } else {
                    update.failed += 1
                }
            }
        }
        update.idle = self.current.is_none() && self.pending.is_empty();
        update.builds = changed.then(|| self.best.clone());
        update
    }
}
