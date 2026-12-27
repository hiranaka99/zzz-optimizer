use zzz_search::{Build, CoordinatorState, Graph, Node, Search, WorkerState};

fn peak(n: usize) -> Search {
    Search {
        candidates: vec![(0..n).map(|i| vec![i as f64]).collect(); 4],
        graph: Graph {
            nodes: vec![
                Node::Read(0),
                Node::Const(-1.),
                Node::Prod(vec![0, 1]),
                Node::Const(30.),
                Node::Sum(vec![2, 3]),
                Node::Prod(vec![0, 4]),
            ],
            roots: vec![5],
        },
        top_n: 7,
        minimum: vec![f64::NEG_INFINITY],
        set_keys: vec![],
    }
}

fn exhaustive(n: usize) -> Vec<Build> {
    let mut builds = Vec::new();
    for index in 0..n.pow(4) {
        let ids = (0..4)
            .rev()
            .map(|d| index / n.pow(d) % n)
            .collect::<Vec<_>>();
        let sum = ids.iter().sum::<usize>() as f64;
        builds.push(Build {
            ids,
            value: sum * (30. - sum),
        });
    }
    builds.sort_by(|a, b| b.value.total_cmp(&a.value));
    builds.truncate(7);
    builds
}

#[test]
fn parallel_partitions_preserve_exhaustive_ties_and_accounting() {
    let expected = exhaustive(12);
    for n in 1..=6 {
        let mut state = CoordinatorState::prepare(peak(12)).unwrap();
        state.set_workers(n);
        let mut workers: Vec<_> = (0..n)
            .map(|id| {
                let mut worker = WorkerState::init(state.init_payload().clone());
                worker.add_work(state.next_assignment(id).unwrap());
                worker
            })
            .collect();
        while state.progress().remaining > 0 {
            for (id, worker) in workers.iter_mut().enumerate().rev() {
                worker.raise_cutoff(state.cutoff());
                let update = worker.step_slice(31 + id);
                let idle = update.idle;
                state.on_worker_progress(id, update);
                let p = state.progress();
                assert_eq!(p.computed + p.skipped + p.remaining, 12u64.pow(4));
                if idle && let Some(work) = state.next_assignment(id) {
                    worker.add_work(work);
                }
            }
        }
        assert_eq!(state.builds(), expected);
    }
}

#[test]
fn live_cutoff_skips_queued_groups_and_unexpanded_engines_but_keeps_ties() {
    let mut candidates = vec![vec![vec![1000.], vec![0.]]];
    for i in 0..6 {
        candidates.push(vec![
            vec![0.],
            vec![if i < 2 { 1. } else { (1 << i) as f64 }],
        ]);
    }
    let input = Search {
        candidates,
        graph: Graph {
            nodes: vec![Node::Read(0)],
            roots: vec![0],
        },
        top_n: 1,
        minimum: vec![f64::NEG_INFINITY],
        set_keys: vec![],
    };
    let rules = zzz_search::SetRules {
        sets: vec![vec![0, 1]; 6],
        fours: vec![0],
        pairs: vec![1],
        rainbow: false,
    };
    let mut state =
        CoordinatorState::prepare_engines(input, Some(rules), vec![vec![0], vec![1]]).unwrap();
    state.set_workers(2);
    let mut workers = [0, 1].map(|_| WorkerState::init(state.init_payload().clone()));
    for (id, w) in workers.iter_mut().enumerate() {
        w.add_work(state.next_assignment(id).unwrap());
    }
    state.on_worker_progress(0, workers[0].step_slice(1));
    assert_eq!(state.cutoff(), 1048.);
    // The other worker still owns the second group. Everything else can
    // be rejected immediately, before that worker has even taken a step.
    assert_eq!(state.progress().skipped, 28);
    workers[1].raise_cutoff(state.cutoff());
    state.on_worker_progress(1, workers[1].step_slice(1));
    assert_eq!(state.progress().remaining, 0);
    assert_eq!(state.progress().computed, 1);
    assert_eq!(
        state.builds(),
        [Build {
            value: 1048.,
            ids: vec![0, 0, 0, 0, 0, 1, 1]
        }]
    );
}

#[test]
fn idle_worker_steals_a_live_prefix_and_finishes_after_the_donor() {
    let mut state = CoordinatorState::prepare(peak(12)).unwrap();
    state.set_workers(2);
    let mut workers = [0, 1].map(|_| WorkerState::init(state.init_payload().clone()));
    for (id, w) in workers.iter_mut().enumerate() {
        w.add_work(state.next_assignment(id).unwrap());
    }
    state.on_worker_progress(0, workers[0].step_slice(13));
    state.on_worker_progress(1, workers[1].step_slice(20000));
    assert!(state.next_assignment(1).is_none());
    assert_eq!(state.request_steal(), Some(0));
    let donation = workers[0].steal().unwrap();
    // Messages from one donor are FIFO, but the coordinator can get
    // other scores before dispatching its donation.
    state.on_stolen_work(0, Some(donation));
    workers[1].add_work(state.next_assignment(1).unwrap());
    state.on_worker_progress(0, workers[0].step_slice(20000));
    assert!(state.progress().remaining > 0);
    workers[1].raise_cutoff(state.cutoff());
    state.on_worker_progress(1, workers[1].step_slice(20000));
    let p = state.progress();
    assert_eq!(p.computed + p.skipped, 12u64.pow(4));
    assert_eq!(state.builds(), exhaustive(12));
}

#[test]
fn stolen_distinct_pairs_keep_the_deferred_graph_and_original_ranks() {
    let n = 12;
    let mut input = peak(n);
    input.candidates.insert(0, vec![vec![0.], vec![-100.]]);
    input.candidates.resize(7, vec![vec![0.]]);
    input.minimum[0] = 0.;
    let mut sets = vec![vec![0; n]; 4];
    sets[0] = (0..n).map(|i| if i == 0 { 1 } else { 2 }).collect();
    sets[1] = (0..n).map(|i| if i == 0 { 1 } else { 3 }).collect();
    sets.resize(6, vec![0]);
    let rules = zzz_search::SetRules {
        sets,
        fours: vec![0],
        pairs: vec![],
        rainbow: true,
    };
    let mut state =
        CoordinatorState::prepare_engines(input, Some(rules), vec![vec![0], vec![1]]).unwrap();
    state.set_workers(3);
    let mut workers = [0, 1, 2].map(|_| WorkerState::init(state.init_payload().clone()));
    for (id, w) in workers.iter_mut().enumerate() {
        if let Some(work) = state.next_assignment(id) {
            w.add_work(work);
            state.on_worker_progress(id, w.step_slice(23));
        }
    }
    let donor = state.request_steal().unwrap();
    let donation = workers[donor].steal().unwrap();
    state.on_stolen_work(donor, Some(donation));
    workers[2].add_work(state.next_assignment(2).unwrap());
    for (id, w) in workers.iter_mut().enumerate().rev() {
        w.raise_cutoff(state.cutoff());
        state.on_worker_progress(id, w.step_slice(30000));
    }
    let p = state.progress();
    assert_eq!(p.computed + p.skipped, 2 * 12u64.pow(4));
    let expected = exhaustive(n)
        .into_iter()
        .map(|mut b| {
            b.ids.insert(0, 0);
            b.ids.resize(7, 0);
            b
        })
        .collect::<Vec<_>>();
    assert_eq!(state.builds(), expected);
}

#[test]
fn stop_drains_in_flight_scores_without_requesting_or_dispatching_more_work() {
    let mut state = CoordinatorState::prepare(peak(12)).unwrap();
    state.set_workers(3);
    let mut worker = WorkerState::init(state.init_payload().clone());
    worker.add_work(state.next_assignment(0).unwrap());
    state.on_worker_progress(0, worker.step_slice(7));
    let best = state.builds()[0].value;
    let last = worker.step_slice(9);
    state.stop();
    state.on_worker_progress(0, last);
    assert!(state.next_assignment(1).is_none());
    assert!(state.request_steal().is_none());
    assert!(state.builds()[0].value >= best);
    assert_eq!(state.progress().computed, 16);
    assert!(state.progress().remaining > 0);
}

#[test]
fn unordered_scores_retain_inventory_insertion_order_across_worker_counts() {
    // All nonzero rows tie. A NaN in the middle must remain there under
    // JavaScript insertion order, even though neither comparison succeeds.
    let input = Search {
        candidates: vec![vec![vec![1.], vec![0.], vec![-1.]]],
        graph: Graph {
            nodes: vec![Node::Read(0), Node::Const(0.), Node::SumFrac([0, 1])],
            roots: vec![2],
        },
        top_n: 3,
        minimum: vec![f64::NEG_INFINITY],
        set_keys: vec![],
    };
    let mut state = CoordinatorState::prepare(input).unwrap();
    state.set_workers(3);
    for id in 0..3 {
        if let Some(work) = state.next_assignment(id) {
            let mut worker = WorkerState::init(state.init_payload().clone());
            worker.add_work(work);
            state.on_worker_progress(id, worker.step_slice(10));
        }
    }
    assert_eq!(
        state.builds().iter().map(|b| b.ids[0]).collect::<Vec<_>>(),
        [0, 1, 2]
    );
    assert!(state.builds()[1].value.is_nan());
}

#[test]
fn raised_cutoff_also_discards_an_undispatched_unrestricted_partition() {
    let mut input = peak(8);
    input.candidates.truncate(1);
    input.graph.roots = vec![0];
    input.top_n = 1;
    let mut state = CoordinatorState::prepare(input).unwrap();
    state.set_workers(2);
    let mut worker = WorkerState::init(state.init_payload().clone());
    worker.add_work(state.next_assignment(0).unwrap());
    state.on_worker_progress(0, worker.step_slice(10));
    assert_eq!(
        state.builds(),
        [Build {
            value: 7.,
            ids: vec![7]
        }]
    );
    assert_eq!(state.progress().skipped, 4);
    assert_eq!(state.progress().remaining, 0);
}

#[test]
fn delayed_donations_and_cutoffs_match_the_exhaustive_peak() {
    // Change the interleaving with a deterministic seed. Includes donors
    // that finish while an idle worker's request is in flight.
    let n = 20;
    let expected = exhaustive(n);
    for seed in 1_u32..=12 {
        let mut state = CoordinatorState::prepare(peak(n)).unwrap();
        let size = state.set_workers(5);
        let mut workers = (0..size)
            .map(|_| WorkerState::init(state.init_payload().clone()))
            .collect::<Vec<_>>();
        let mut active = vec![false; size];
        let mut requests = Vec::new();
        let mut random = seed;
        let mut next = || {
            random = random.wrapping_mul(1664525).wrapping_add(1013904223);
            random as usize
        };
        for _ in 0..5000 {
            for id in 0..size {
                if !active[id]
                    && let Some(batch) = state.next_assignment(id)
                {
                    workers[id].add_work(batch);
                    active[id] = true;
                }
            }
            if state.progress().remaining == 0 {
                break;
            }
            while let Some(donor) = state.request_steal() {
                requests.push(donor);
            }
            if !requests.is_empty() && (next() % 3 == 0 || !active.contains(&true)) {
                let donor = requests.remove(0);
                state.on_stolen_work(donor, workers[donor].steal());
                continue;
            }
            let id = next() % size;
            if !active[id] {
                continue;
            }
            if next() % 3 != 0 {
                workers[id].raise_cutoff(state.cutoff());
            }
            let update = workers[id].step_slice(if id == 0 { 40000 } else { next() % 1200 + 1 });
            active[id] = !update.idle;
            state.on_worker_progress(id, update);
        }
        let p = state.progress();
        assert_eq!(p.computed + p.skipped, n.pow(4) as u64);
        assert_eq!(state.builds(), expected);
    }
}

#[test]
fn varying_numeric_tables_distribute_work_only_when_indices_are_safe() {
    use zzz_search::Literal::Number;
    let input = |middle: f64| Search {
        candidates: vec![vec![vec![0.], vec![middle], vec![2.]]],
        graph: Graph {
            nodes: vec![
                Node::Read(0),
                Node::Subscript([0], vec![Number(1.), Number(3.), Number(2.)]),
            ],
            roots: vec![1],
        },
        top_n: 3,
        minimum: vec![f64::NEG_INFINITY],
        set_keys: vec![],
    };
    let mut state = CoordinatorState::prepare(input(1.)).unwrap();
    assert_eq!(state.set_workers(3), 3);
    for id in 0..3 {
        let mut worker = WorkerState::init(state.init_payload().clone());
        worker.add_work(state.next_assignment(id).unwrap());
        state.on_worker_progress(id, worker.step_slice(1));
    }
    assert_eq!(
        state.builds().iter().map(|b| b.ids[0]).collect::<Vec<_>>(),
        [1, 2, 0]
    );

    // Integral endpoints alone do not rule out an undefined middle cell.
    for index in [0.5, 3.] {
        let mut state = CoordinatorState::prepare(input(index)).unwrap();
        assert_eq!(state.set_workers(3), 1);
        let mut worker = WorkerState::init(state.init_payload().clone());
        worker.add_work(state.next_assignment(0).unwrap());
        state.on_worker_progress(0, worker.step_slice(3));
        assert_eq!(
            state.builds().iter().map(|b| b.ids[0]).collect::<Vec<_>>(),
            [0, 1, 2]
        );
        assert!(state.builds()[1].value.is_nan());
    }
}
