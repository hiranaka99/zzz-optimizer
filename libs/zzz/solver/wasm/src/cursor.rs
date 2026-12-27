use crate::{
    Search, Work,
    bounds::{Range, SlotRanges},
    budget::Budgets,
};

/// Resumable depth-first traversal of one product. Traversal order is
/// independent of the order in which the graph sums its stat columns.
pub(crate) struct Cursor {
    work: Work,
    order: Vec<usize>,
    suffix: Vec<u64>,
    steps: Vec<usize>,
    check_bounds: bool,
    ranges: SlotRanges,
    original: SlotRanges,
    depth: usize,
    positions: Vec<usize>,
    ids: Vec<usize>,
    pub remaining: u64,
}

impl Cursor {
    pub fn new(
        work: Work,
        ranges: SlotRanges,
        order: Vec<usize>,
        search: &Search,
        values: &mut [Range],
        budgets: &Budgets,
    ) -> Self {
        let mut suffix = vec![0; order.len()];
        let mut remaining = 1;
        for (i, &slot) in order.iter().enumerate().rev() {
            suffix[i] = remaining;
            remaining *= work.slots[slot].len() as u64;
        }
        // The worker keeps one cursor live. Invariant values remain in its
        // scratch buffer until this cursor finishes, even across slices.
        let check_bounds = remaining > 64;
        let mut steps = Vec::new();
        if check_bounds {
            search.graph.bounds(&ranges, values, budgets);
            let mut active = vec![false; values.len()];
            for &root in &search.graph.roots {
                active[root] = true
            }
            for (i, node) in search.graph.nodes.iter().enumerate().rev() {
                if active[i] && !values[i].fixed() {
                    steps.push(i);
                    for &arg in node.inputs() {
                        active[arg] = true
                    }
                }
            }
            steps.reverse();
        }
        let positions = vec![0; order.len()];
        let ids = positions.clone();
        Self {
            work,
            order,
            suffix,
            steps,
            check_bounds,
            original: ranges.clone(),
            ranges,
            depth: 0,
            positions,
            ids,
            remaining,
        }
    }

    /// Return zero for one legal build, or the number of skipped builds.
    pub fn next(
        &mut self,
        search: &Search,
        cutoff: f64,
        budgets: &Budgets,
        values: &mut [Range],
        ids: &mut [usize],
    ) -> u64 {
        loop {
            let d = self.depth;
            let i = self.order[d];
            let slot = &self.work.slots[i];
            if self.positions[d] == slot.len() {
                self.positions[d] = 0;
                self.ranges[i].copy_from_slice(&self.original[i]);
                self.depth -= 1;
                continue;
            }
            let id = slot[self.positions[d]];
            self.positions[d] += 1;
            self.ids[i] = id;
            if d + 1 == self.order.len() {
                ids.copy_from_slice(&self.ids);
                self.remaining -= 1;
                return 0;
            }
            if self.suffix[d] > 2 && slot.len() > 1 && self.check_bounds {
                for (value, &stat) in self.ranges[i].iter_mut().zip(&search.candidates[i][id]) {
                    *value = Range::point(stat)
                }
                search.graph.evaluate_bounds(
                    &self.ranges,
                    values,
                    budgets,
                    self.steps.iter().copied(),
                );
                if !search.feasible(values, cutoff) {
                    self.remaining -= self.suffix[d];
                    return self.suffix[d];
                }
            }
            self.depth += 1;
        }
    }
}
