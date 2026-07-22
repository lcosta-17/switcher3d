/* Demo autonoma: dati fittizi, nessun endpoint e nessuna navigazione esterna. */
const TOOLS = [
  { slug: "tool-one", name: "Tool One", tagline: "Workspace",
    description: "Primo strumento dimostrativo fornito dall'applicazione host.", current: true },
  { slug: "tool-two", name: "Tool Two", tagline: "Campaigns",
    description: "Secondo strumento dimostrativo fornito dall'applicazione host." },
  { slug: "tool-three", name: "Tool Three", tagline: "Automation",
    description: "Strumento non disponibile per mostrare lo stato bloccato.", locked: true },
];

const isMac = /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);
document.querySelectorAll("#key-label, .keys .k").forEach((node) => {
  if (node.textContent.trim() === "Alt" && isMac) node.textContent = "\u2325";
});

const demo = FlazioSwitch3D.init({
  tools: TOOLS,
  holdKey: "Shift",
  onOpen: (tool) => {
    document.querySelector("#demo-result").textContent = `Selezionato: ${tool.name}`;
  },
});

document.querySelector("#open-demo").addEventListener("click", () => demo.open());
