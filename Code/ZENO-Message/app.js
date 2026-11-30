const tabs = document.querySelectorAll(".tab");
const panels = {
  send: document.querySelector("#send-panel"),
  inbox: document.querySelector("#inbox-panel"),
  device: document.querySelector("#device-panel")
};

tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    tabs.forEach((item) => item.classList.toggle("active", item === tab));
    Object.entries(panels).forEach(([name, panel]) => {
      panel.classList.toggle("hidden", name !== tab.dataset.panel);
    });
  });
});

const message = document.querySelector("#message");
const count = document.querySelector("#char-count");

message.addEventListener("input", () => {
  count.textContent = message.value.length + " / 2000";
});
