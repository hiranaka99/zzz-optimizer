use zzz_search::{Build, CoordinatorState, Graph, Node, Search, WorkerState};

fn search(engines: Vec<Vec<f64>>, discs: Vec<Vec<f64>>, nodes: Vec<Node>) -> Search {
    let mut candidates = vec![engines, discs];
    candidates.resize(7, vec![vec![0.; candidates[0][0].len()]]);
    Search {
        candidates,
        graph: Graph {
            roots: vec![nodes.len() - 1],
            nodes,
        },
        minimum: vec![f64::NEG_INFINITY],
        top_n: 1,
        set_keys: vec![],
    }
}

fn finish(state: &mut CoordinatorState, total: u64) {
    let mut worker = WorkerState::init(state.init_payload().clone());
    while let Some(work) = state.next_assignment(0) {
        worker.add_work(work);
        loop {
            let update = worker.step_slice(7);
            let idle = update.idle;
            state.on_worker_progress(0, update);
            let p = state.progress();
            assert_eq!(p.computed + p.skipped + p.remaining, total);
            if idle {
                break;
            }
        }
    }
    assert_eq!(state.progress().total, total);
    assert_eq!(state.progress().remaining, 0);
}

#[test]
fn separated_copies_share_scores_and_equal_cutoffs_keep_earlier_ranks() {
    let mut input = search(
        vec![vec![1.], vec![2.], vec![3.], vec![2.]],
        vec![vec![0.]],
        vec![Node::Read(0), Node::Const(2.), Node::Min(vec![0, 1])],
    );
    input.top_n = 3;
    let mut state =
        CoordinatorState::prepare_engines(input, None, vec![vec![0], vec![1, 3], vec![2]]).unwrap();
    finish(&mut state, 4);
    assert_eq!(
        state.builds(),
        [1, 2, 3].map(|id| Build {
            value: 2.,
            ids: vec![id, 0, 0, 0, 0, 0, 0]
        })
    );
    // The weak configuration is below the live cutoff. The two identical
    // configurations share a score, even though another tie separates them.
    assert_eq!(state.progress().computed, 2);
}

#[test]
fn competing_stats_cannot_both_supply_their_maximum_to_a_product() {
    let mut input = search(
        vec![vec![0., 0.], vec![1., 1.]],
        vec![vec![3., 1.], vec![1., 3.]],
        vec![Node::Read(0), Node::Read(1), Node::Prod(vec![0, 1])],
    );
    input.minimum[0] = 5.;
    let mut state = CoordinatorState::prepare_engines(input, None, vec![vec![0], vec![1]]).unwrap();
    // The box admits 3*3, but the first configuration has x+y = 4.
    assert_eq!(state.progress().skipped, 2);
    finish(&mut state, 4);
    assert_eq!(
        state.builds(),
        [Build {
            value: 8.,
            ids: vec![1, 0, 0, 0, 0, 0, 0]
        }]
    );
}

#[test]
fn positive_fraction_and_its_numerator_stat_compete_within_a_slot() {
    let mut input = search(
        vec![vec![0., 0.], vec![0., 0.]],
        vec![vec![3., 2.], vec![2., 1.]],
        vec![
            Node::Read(0),
            Node::Read(1),
            Node::Const(1.),
            Node::SumFrac([2, 1]),
            Node::Prod(vec![0, 3]),
        ],
    );
    input.minimum[0] = 1.1;
    let state = CoordinatorState::prepare_engines(input, None, vec![vec![0], vec![1]]).unwrap();
    assert_eq!(state.progress().skipped, 4);
}

#[test]
fn capped_bilinear_and_fraction_share_a_slot() {
    let mut input = search(
        vec![vec![0.; 3]; 2],
        vec![vec![1., 0., 2.], vec![0., 1., 2.], vec![0., 0., 1.]],
        vec![
            Node::Read(0),
            Node::Read(1),
            Node::Read(2),
            Node::Const(1.),
            Node::Const(2.),
            Node::Min(vec![0, 3]),
            Node::Prod(vec![5, 1]),
            Node::Sum(vec![3, 6]),
            Node::SumFrac([4, 2]),
            Node::Prod(vec![7, 8]),
        ],
    );
    input.minimum[0] = 1.;
    let state = CoordinatorState::prepare_engines(input, None, vec![vec![0], vec![1]]).unwrap();
    // Only the impossible corner combines both stats and the best fraction.
    assert_eq!(state.progress().skipped, 6);
}

#[test]
fn a_four_piece_bonus_and_high_stats_cannot_use_the_same_slots() {
    let mut input = search(
        vec![vec![20., 0.], vec![0., 0.]],
        vec![vec![0., 1.], vec![1., 0.]],
        vec![
            Node::Read(0),
            Node::Read(1),
            Node::Const(1.),
            Node::Const(0.),
            Node::Const(4.),
            Node::Threshold([1, 4, 2, 3]),
            Node::Sum(vec![0, 2]),
            Node::Sum(vec![2, 5]),
            Node::Prod(vec![6, 7]),
        ],
    );
    input.candidates.resize_with(7, Vec::new);
    for slot in &mut input.candidates[2..] {
        *slot = vec![vec![0., 1.], vec![1., 0.]];
    }
    input.set_keys = vec![1];
    // The box admits 27 * 2. Spending four slots for the bonus leaves
    // just two for extra power, and the normalized sum rules out 51.
    input.minimum[0] = 51.;
    let state = CoordinatorState::prepare_engines(input, None, vec![vec![0], vec![1]]).unwrap();
    assert_eq!(state.progress().skipped, 128);
}

#[test]
fn different_off_slots_and_specialized_scores_survive_deferred_expansion() {
    let mut input = search(
        vec![vec![0., 0.], vec![1., 0.], vec![0., 0.]],
        vec![vec![0., 1.], vec![0., 2.]],
        vec![
            Node::Read(0),
            Node::Read(1),
            Node::Const(1.),
            Node::Const(-1.),
            Node::Prod(vec![1, 3]),
            Node::Const(10.),
            Node::Sum(vec![4, 5]),
            Node::Threshold([0, 2, 6, 1]),
        ],
    );
    input.candidates[2] = vec![vec![0., 3.], vec![0., 4.]];
    input.top_n = 5;
    let rules = zzz_search::SetRules {
        sets: vec![vec![1, 2], vec![1, 3], vec![0], vec![0], vec![0], vec![0]],
        fours: vec![0],
        pairs: vec![],
        rainbow: true,
    };
    let mut state =
        CoordinatorState::prepare_engines(input, Some(rules), vec![vec![0, 2], vec![1]]).unwrap();
    finish(&mut state, 12);
    let expected = [
        (6., 0, 1, 1),
        (6., 1, 0, 0),
        (6., 2, 1, 1),
        (5., 0, 0, 1),
        (5., 0, 1, 0),
    ];
    assert_eq!(
        state.builds(),
        expected.map(|(value, id, a, b)| Build {
            value,
            ids: vec![id, a, b, 0, 0, 0, 0]
        })
    );
}

#[test]
fn shared_group_product_rejects_an_unreachable_minimum_before_dispatch() {
    let mut input = search(
        vec![vec![0., 0.]],
        vec![vec![3., 1.], vec![1., 3.]],
        vec![Node::Read(0), Node::Read(1), Node::Prod(vec![0, 1])],
    );
    input.minimum[0] = 5.;
    let rules = zzz_search::SetRules {
        sets: vec![vec![0, 0], vec![0], vec![0], vec![0], vec![1], vec![1]],
        fours: vec![0],
        pairs: vec![1],
        rainbow: true,
    };
    let state = CoordinatorState::prepare_grouped(input, rules, true).unwrap();
    assert_eq!(state.progress().skipped, 2);
}

#[test]
fn randomized_multi_engine_products_match_exhaustive_maxima_and_top_n() {
    // All inputs are synthetic. Compute scores directly in slot order.
    // Alternating workers receive only the original init and their own batches.
    let mut seed = 0x9a728e35u32;
    let mut random = || {
        seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
        (seed >> 16) as usize
    };
    for trial in 0..400 {
        let c = (random() % 97 + 1) as f64 / 7.;
        let cap = (random() % 50 + 1) as f64 / 3.;
        let mut row = || {
            vec![
                (random() % 80) as f64 / 11.,
                (random() % 100) as f64 / 17.,
                (random() % 42) as f64 / 13.,
                0.,
                0.,
            ]
        };
        let first = row();
        let mut candidates = vec![vec![first.clone(), row(), first, row()]];
        let mut sets = vec![];
        for slot in 0..6 {
            let mut rows = vec![row(), row()];
            let set_ids = vec![usize::from(slot >= 4), 1 + slot % 2];
            for (r, &set) in rows.iter_mut().zip(&set_ids) {
                if set < 2 {
                    r[3 + set] = 1.;
                }
            }
            sets.push(set_ids);
            candidates.push(rows);
        }
        // Keep the cap variable over the eligible union. A fixed cap
        // changes the scoring basis to a per-candidate scalar product.
        let cap = cap + candidates[1..].iter().map(|slot| slot[0][0]).sum::<f64>();
        candidates[0][1][0] = 0.;
        candidates[0][3][0] = cap;
        let mut nodes = vec![
            Node::Read(0),
            Node::Read(1),
            Node::Read(2),
            Node::Const(c),
            Node::Const(cap),
            Node::SumFrac([3, 2]),
            Node::Min(vec![4, 0]),
            Node::Prod(vec![6, 1]),
            Node::Sum(vec![3, 7]),
            Node::Read(3),
            Node::Read(4),
            Node::Const(2.),
            Node::Const(4.),
            Node::Const(0.),
            Node::Threshold([9, 11, 3, 13]),
            Node::Threshold([9, 12, 4, 13]),
            Node::Threshold([10, 11, 4, 13]),
            Node::Sum(vec![3, 14, 15, 16]),
            Node::Max(vec![0, 1]),
        ];
        let shape = trial % 5;
        nodes.push(Node::Prod(match shape {
            0 => vec![0, 1, 2],
            1 => vec![0, 5],
            2 => vec![8, 5],
            3 => vec![0, 17, 5],
            _ => vec![18, 2], // unsupported factor, must retain the safe bound
        }));
        let grouped = trial % 3 != 0;
        let rainbow = trial % 3 == 1;
        let mut expected = vec![];
        for engine in 0..4 {
            for mask in 0..64 {
                let mut ids = vec![engine];
                let mut stats = candidates[0][engine].clone();
                for i in 0..6 {
                    let id = (mask >> i) & 1;
                    ids.push(id);
                    for (s, x) in stats.iter_mut().zip(&candidates[i + 1][id]) {
                        *s += x;
                    }
                }
                let [x, y, z, a, b] = stats[..] else {
                    unreachable!()
                };
                if grouped && (a < 4. || (!rainbow && b != 2.)) {
                    continue;
                }
                let fraction = c / (c + z);
                let mut bonus = c;
                if a >= 2. {
                    bonus += c
                }
                if a >= 4. {
                    bonus += cap
                }
                if b >= 2. {
                    bonus += cap
                }
                let value = match shape {
                    0 => x * y * z,
                    1 => x * fraction,
                    2 => (c + cap.min(x) * y) * fraction,
                    3 => x * bonus * fraction,
                    _ => x.max(y) * z,
                };
                expected.push(Build { value, ids });
            }
        }
        let total = expected.len() as u64;
        expected.sort_by(|a, b| b.value.total_cmp(&a.value).then(a.ids.cmp(&b.ids)));
        let top_n = 1 + random() % 9;
        expected.truncate(top_n);
        let minimum = if trial % 2 == 0 {
            expected[0].value
        } else {
            f64::NEG_INFINITY
        };
        expected.retain(|b| b.value >= minimum);
        let input = Search {
            candidates,
            graph: Graph {
                nodes,
                roots: vec![19],
            },
            top_n,
            minimum: vec![minimum],
            set_keys: vec![3, 4],
        };
        let rules = grouped.then_some(zzz_search::SetRules {
            sets,
            fours: vec![0],
            pairs: if rainbow { vec![] } else { vec![1] },
            rainbow,
        });
        let mut state =
            CoordinatorState::prepare_engines(input, rules, vec![vec![0, 2], vec![1], vec![3]])
                .unwrap();
        let mut workers = [0, 1].map(|_| WorkerState::init(state.init_payload().clone()));
        let mut id = 0;
        while let Some(work) = state.next_assignment(id) {
            let worker = &mut workers[id];
            let encoded = postcard::to_allocvec(&work).unwrap();
            worker.add_work(postcard::from_bytes::<zzz_search::Assignment>(&encoded).unwrap());
            loop {
                worker.raise_cutoff(state.cutoff());
                let update = worker.step_slice(9);
                let idle = update.idle;
                state.on_worker_progress(id, update);
                if idle {
                    break;
                }
            }
            id ^= 1;
        }
        let p = state.progress();
        assert_eq!(
            (p.total, p.computed + p.skipped, p.remaining),
            (total, total, 0)
        );
        assert_eq!(state.builds(), expected, "trial {trial}");
    }
}

#[test]
fn ordinary_products_use_the_final_scoring_basis_for_pruning() {
    // At the original precision (2+7)*0.1 is one ULP below the projected
    // value. This score must survive a cutoff set to that last bit.
    for competing in [false, true] {
        let mut input = search(
            vec![vec![2., 0.], vec![0., 2.]],
            vec![vec![7., 1.], vec![0., 1.]],
            vec![
                Node::Read(0),
                Node::Const(0.1),
                Node::Prod(vec![0, 1]),
                Node::Read(1),
                Node::Prod(vec![2, 3]),
            ],
        );
        if competing {
            input.candidates[0] = vec![vec![3., 1.], vec![1., 3.]];
            input.candidates[1] = vec![vec![0., 0.]];
        } else {
            input.candidates[0][1][1] = 0.;
        }
        input.minimum[0] = if competing { 0.5 } else { 0.1 * 2. + 0.1 * 7. };
        let rules = zzz_search::SetRules {
            sets: vec![
                vec![0; input.candidates[1].len()],
                vec![0],
                vec![0],
                vec![0],
                vec![1],
                vec![1],
            ],
            fours: vec![0],
            pairs: vec![1],
            rainbow: false,
        };
        let mut state = CoordinatorState::prepare_grouped(input, rules, false).unwrap();
        finish(&mut state, if competing { 2 } else { 4 });
        if competing {
            assert_eq!(state.progress().computed, 0);
        } else {
            assert_eq!(
                state.builds()[0].value.to_bits(),
                (0.1_f64 * 2. + 0.1 * 7.).to_bits()
            );
        }
    }
}

#[test]
fn a_new_worker_inherits_the_cutoff_from_all_ranked_copies() {
    // The first configuration supplies two copies of the score 6.
    // The second's box reaches 6, but its best disc only scores 3.
    let mut input = search(
        vec![vec![1., 0., 0.], vec![0., 0., 0.], vec![1., 0., 0.]],
        vec![vec![0., 6., 3.], vec![0., 3., 6.]],
        vec![
            Node::Read(0),
            Node::Const(1.),
            Node::Read(1),
            Node::Read(2),
            Node::Min(vec![2, 3]),
            Node::Const(6.),
            Node::Const(0.),
            Node::Threshold([0, 1, 5, 4]),
        ],
    );
    // Give the first configuration only a single legal disc.
    input
        .graph
        .nodes
        .extend([Node::Const(6.), Node::Threshold([0, 1, 2, 8])]);
    input.graph.roots.push(9);
    input.minimum.push(6.);
    input.top_n = 2;
    let mut state =
        CoordinatorState::prepare_engines(input, None, vec![vec![0, 2], vec![1]]).unwrap();
    let mut first = WorkerState::init(state.init_payload().clone());
    let mut second = WorkerState::init(state.init_payload().clone());
    first.add_work(state.next_assignment(0).unwrap());
    state.on_worker_progress(0, first.step_slice(10));
    assert_eq!(state.cutoff(), 6.);
    second.add_work(state.next_assignment(1).unwrap());
    let update = second.step_slice(10);
    assert!(update.builds.as_ref().is_none_or(Vec::is_empty));
    state.on_worker_progress(1, update);
    assert_eq!(state.progress().remaining, 0);
}

#[test]
fn the_selected_configuration_can_expose_a_product_behind_a_branch() {
    let mut input = search(
        vec![vec![0., 0., 1.], vec![0., 0., 0.]],
        vec![vec![1., 3., 0.], vec![3., 1., 0.]],
        vec![
            Node::Read(0),
            Node::Read(1),
            Node::Read(2),
            Node::Const(1.),
            Node::Const(5.),
            Node::Prod(vec![0, 1]),
            Node::Threshold([2, 3, 5, 4]),
        ],
    );
    input.minimum[0] = 5.;
    let mut state = CoordinatorState::prepare_engines(input, None, vec![vec![0], vec![1]]).unwrap();
    assert_eq!(state.progress().skipped, 2);
    finish(&mut state, 4);
    assert_eq!(state.builds()[0].ids, [1, 0, 0, 0, 0, 0, 0]);
}

#[test]
fn a_global_limit_counts_ineligible_discs_before_any_configuration_is_requested() {
    let mut input = search(
        vec![vec![0.], vec![0.]],
        vec![vec![0.], vec![1.]],
        vec![Node::Read(0)],
    );
    input.graph.roots.push(0);
    input.minimum.push(1.);
    let rules = zzz_search::SetRules {
        sets: vec![vec![0, 0], vec![0], vec![0], vec![0], vec![1], vec![1]],
        fours: vec![0],
        pairs: vec![1],
        rainbow: false,
    };
    let mut state =
        CoordinatorState::prepare_engines(input, Some(rules), vec![vec![0], vec![1]]).unwrap();
    assert_eq!(state.progress().skipped, 2);
    finish(&mut state, 4);
    assert_eq!(state.builds()[0].ids, [0, 1, 0, 0, 0, 0, 0]);
}
