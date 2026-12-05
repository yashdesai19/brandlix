let timer: ReturnType<typeof setTimeout> | undefined;

/** Shows the shared ink toast. Created lazily on first use, as in the original shell.js. */
export function toast(message: string): void {
  let el = document.querySelector<HTMLDivElement>(".toast");
  if (!el) {
    el = document.createElement("div");
    el.className = "toast";
    el.setAttribute("role", "status");
    document.body.append(el);
  }
  const node = el;
  node.textContent = message;
  node.classList.add("on");
  clearTimeout(timer);
  timer = setTimeout(() => node.classList.remove("on"), 2200);
}
