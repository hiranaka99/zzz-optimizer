//! One instance per worker. JS only borrows the scratch buffer between
//! calls. Rust owns every allocation, including the state across slices.
use crate::{CoordinatorState, WorkerState};
use serde::{Serialize, de::DeserializeOwned};
use std::cell::RefCell;

thread_local! {
    static BUFFER: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
    static COORDINATOR: RefCell<Option<CoordinatorState>> = const { RefCell::new(None) };
    static UPDATE: RefCell<crate::Update> = RefCell::default();
    static WORKER: RefCell<Option<WorkerState>> = const { RefCell::new(None) };
}

#[unsafe(no_mangle)]
pub fn reserve(len: usize) -> *mut u8 {
    BUFFER.with_borrow_mut(|bytes| {
        bytes.resize(len, 0);
        bytes.as_mut_ptr()
    })
}

#[unsafe(no_mangle)]
pub fn pointer() -> *const u8 {
    BUFFER.with_borrow(|bytes| bytes.as_ptr())
}

#[unsafe(no_mangle)]
pub fn length() -> usize {
    BUFFER.with_borrow(Vec::len)
}

fn receive<T: DeserializeOwned>() -> T {
    BUFFER.with_borrow(|bytes| postcard::from_bytes(bytes).expect("Invalid Search message"))
}

fn send(value: impl Serialize) {
    BUFFER.set(postcard::to_allocvec(&value).unwrap());
}

fn coordinator<R>(f: impl FnOnce(&mut CoordinatorState) -> R) -> R {
    COORDINATOR.with_borrow_mut(|state| f(state.as_mut().unwrap()))
}

#[unsafe(no_mangle)]
pub fn prepare(count: usize) -> isize {
    let (search, groups, rules): (_, Vec<Vec<usize>>, _) = receive();
    let result = if !groups.is_empty() {
        CoordinatorState::prepare_engines(search, rules, groups)
    } else if let Some(rules) = rules {
        CoordinatorState::prepare_grouped(search, rules, false)
    } else {
        CoordinatorState::prepare(search)
    };
    match result {
        Ok(mut state) => {
            let workers = state.set_workers(count);
            send(state.init_payload());
            COORDINATOR.set(Some(state));
            workers as isize
        }
        Err(msg) => {
            BUFFER.set(msg.as_bytes().to_vec());
            -1
        }
    }
}

#[unsafe(no_mangle)]
pub fn next_assignment(id: usize) -> bool {
    if let Some(work) = coordinator(|state| state.next_assignment(id)) {
        send(work);
        true
    } else {
        false
    }
}

#[unsafe(no_mangle)]
pub fn on_worker_progress(id: usize) {
    coordinator(|state| state.on_worker_progress(id, receive()));
}

#[unsafe(no_mangle)]
pub fn snapshot() {
    coordinator(|state| send((state.progress(), state.builds())));
}

#[unsafe(no_mangle)]
pub fn init() {
    WORKER.set(Some(WorkerState::init(receive::<crate::WorkerInit>())));
}

#[unsafe(no_mangle)]
pub fn add_work() {
    WORKER.with_borrow_mut(|state| {
        state
            .as_mut()
            .unwrap()
            .add_work(receive::<crate::Assignment>())
    });
}

#[unsafe(no_mangle)]
pub fn step_slice(budget: usize) -> bool {
    UPDATE.with_borrow_mut(|update| {
        WORKER.with_borrow_mut(|state| state.as_mut().unwrap().advance(budget, update));
        update.idle
    })
}

#[unsafe(no_mangle)]
pub fn flush() {
    let mut update = UPDATE.take();
    WORKER.with_borrow_mut(|state| state.as_mut().unwrap().report(&mut update));
    send(update);
}

#[unsafe(no_mangle)]
pub fn cutoff() -> f64 {
    coordinator(|state| state.cutoff())
}

#[unsafe(no_mangle)]
pub fn finished() -> bool {
    coordinator(|state| state.progress().remaining == 0)
}

#[unsafe(no_mangle)]
pub fn request_steal() -> isize {
    coordinator(|state| state.request_steal().map_or(-1, |id| id as isize))
}

#[unsafe(no_mangle)]
pub fn on_stolen_work(id: usize) {
    coordinator(|state| state.on_stolen_work(id, receive()));
}

#[unsafe(no_mangle)]
pub fn steal() {
    WORKER.with_borrow_mut(|state| send(state.as_mut().unwrap().steal()));
}

#[unsafe(no_mangle)]
pub fn raise_cutoff(cutoff: f64) {
    WORKER.with_borrow_mut(|state| state.as_mut().unwrap().raise_cutoff(cutoff));
}

#[unsafe(no_mangle)]
pub fn stop() {
    coordinator(CoordinatorState::stop);
}
