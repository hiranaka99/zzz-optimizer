use zzz_search::{Build, CoordinatorState, Graph, Node, Search, WorkerState};

#[test]
fn unrestricted_search_ranks_matching_builds_across_slices() {
    // All pairs whose combined second stat reaches 1. The first stat is
    // capped at 4, so two different pairs and two copies tie at the top.
    let left = [[2., 0.], [3., 1.], [2., 0.]];
    let right = [[1., 0.], [2., 1.], [0., 1.]];
    let search = Search {
        candidates: vec![left.map(Vec::from).into(), right.map(Vec::from).into()],
        graph: Graph {
            nodes: vec![
                Node::Read(0),
                Node::Const(4.),
                Node::Min(vec![0, 1]),
                Node::Read(1),
            ],
            roots: vec![2, 3],
        },
        minimum: vec![f64::NEG_INFINITY, 1.],
        top_n: 3,
    };
    let mut coordinator = CoordinatorState::prepare(search).unwrap();
    let mut worker = WorkerState::init(coordinator.init_payload().clone());
    worker.add_work(coordinator.next_assignment(0).unwrap());
    while coordinator.progress().remaining > 0 {
        let update = worker.step_slice(2);
        assert!(update.computed + update.skipped > 0);
        coordinator.on_worker_progress(0, update);
    }
    let mut expected = Vec::new();
    for (i, a) in left.iter().enumerate() {
        for (j, b) in right.iter().enumerate() {
            if a[1] + b[1] >= 1. {
                expected.push(Build {
                    value: (a[0] + b[0]).min(4.),
                    ids: vec![i, j],
                });
            }
        }
    }
    expected.sort_by(|a, b| b.value.total_cmp(&a.value));
    assert_eq!(coordinator.builds(), &expected[..3]);
    let progress = coordinator.progress();
    assert_eq!(progress.total, 9);
    assert_eq!(progress.computed + progress.skipped, progress.total);
    assert_eq!(progress.failed, 2);
    assert!(coordinator.next_assignment(0).is_none());
}
