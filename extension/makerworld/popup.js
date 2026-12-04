const DEFAULT_BASE = "https://www.manish3d.com";
const radios = [...document.querySelectorAll('input[name="destino"]')];
const otro = document.getElementById("otro");
const estado = document.getElementById("estado");

async function guardar(baseUrl) {
  await chrome.storage.sync.set({ baseUrl });
  estado.textContent = `Destino: ${baseUrl}`;
}

chrome.storage.sync.get({ baseUrl: DEFAULT_BASE }).then(({ baseUrl }) => {
  const fijo = radios.find((r) => r.value === baseUrl);
  if (fijo) fijo.checked = true;
  else {
    radios.find((r) => r.value === "otro").checked = true;
    otro.hidden = false;
    otro.value = baseUrl;
  }
  estado.textContent = `Destino: ${baseUrl}`;
});

for (const radio of radios) {
  radio.addEventListener("change", () => {
    otro.hidden = radio.value !== "otro";
    if (radio.value !== "otro") guardar(radio.value);
    else otro.focus();
  });
}

otro.addEventListener("change", () => {
  try {
    const url = new URL(otro.value);
    // Las páginas que no sean localhost o manish3d.com no reciben los datos:
    // el puente solo corre en esos dominios (ver manifest.json).
    guardar(url.origin);
  } catch {
    estado.textContent = "La dirección no es válida.";
  }
});
