/** Ref for sticky bars whose measured height offsets other content. */
export function publishHeight(property: string) {
  return (node: HTMLElement | null) => {
    if (!node) return
    const style = document.documentElement.style
    const update = () => {
      const height = `${node.offsetHeight}px`
      if (style.getPropertyValue(property) !== height)
        style.setProperty(property, height)
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => {
      observer.disconnect()
      style.removeProperty(property)
    }
  }
}
