// jsdom has no layout. Tests that need measurements or visibility changes
// supply their own observer callbacks. Some frontend tests run in Node.
if (typeof Element !== 'undefined') {
  Element.prototype.scrollIntoView ??= () => {}
  class Observer {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  for (const name of ['ResizeObserver', 'IntersectionObserver']) {
    if (!(name in globalThis)) Object.assign(globalThis, { [name]: Observer })
  }
}
