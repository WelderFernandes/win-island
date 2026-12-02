// Berê · página de apresentação. Movimento só por CSS e por IntersectionObserver.
(() => {
  const notch = document.getElementById("notch");
  if (notch) {
    notch.classList.add("playing");
    // toque ou foco abre o notch também (teclado e celular)
    notch.addEventListener("click", () => notch.classList.toggle("open"));
  }

  const items = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window)) {
    items.forEach((el) => el.classList.add("in"));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const index = [...items].indexOf(entry.target);
        entry.target.style.transitionDelay = `${(index % 3) * 120}ms`;
        entry.target.classList.add("in");
        io.unobserve(entry.target);
      }
    },
    { threshold: 0.15 }
  );
  items.forEach((el) => io.observe(el));
})();
