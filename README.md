# Flazio Switch3D

Componente UI standalone per selezionare gli strumenti Flazio con un coverflow 3D.
È scritto in HTML, CSS e JavaScript vanilla, non richiede build e non contiene
URL, credenziali, cataloghi o dipendenze da Flazio Suite Hub.

Il progetto che lo integra è responsabile di:

- recuperare catalogo e permessi dal proprio backend;
- impostare `current` e `locked` per ogni strumento;
- passare gli URL corretti per il proprio ambiente;
- gestire eventualmente la navigazione con `onOpen`.

## File pubblici

Con GitHub Pages attivo su `main`:

```text
https://lcosta-17.github.io/switcher3d/switch3d.js
https://lcosta-17.github.io/switcher3d/switch3d.css
https://lcosta-17.github.io/switcher3d/
```

## API

```html
<link rel="stylesheet" href="https://lcosta-17.github.io/switcher3d/switch3d.css">
<script src="https://lcosta-17.github.io/switcher3d/switch3d.js"></script>
<script>
  FlazioSwitch3D.init({
    holdKey: "Shift",
    tools: catalogFromYourBackend,
    onOpen: function (tool) {
      window.location.assign(tool.url);
    }
  });
</script>
```

Ogni elemento di `tools` può contenere:

```js
{
  slug: "tool-id",
  name: "Nome tool",
  tagline: "Categoria",
  description: "Descrizione",
  url: "https://url-fornito-dall-app.example",
  current: false,
  locked: false,
  svg: "<svg>...</svg>"
}
```

`init()` restituisce `{ open, close, destroy }`.

## Responsabilità del componente

Lo Switch3D gestisce esclusivamente:

- rendering e animazioni 3D;
- apertura tramite pressione prolungata del tasto configurato;
- navigazione con rotellina, frecce e tastiera;
- visualizzazione degli stati `current` e `locked`;
- callback `onOpen(tool)`.

Non effettua richieste di rete e non conosce SSO, sessioni o permessi.

## React / Next.js

`react/Switch3D.jsx` è un wrapper di riferimento. Riceve `assetUrl` e `tools`
dall'applicazione host e carica il motore pubblicato da questa repository.

```jsx
<Switch3D
  assetUrl={process.env.NEXT_PUBLIC_SWITCH3D_URL}
  tools={tools}
  holdKey="Shift"
  onOpen={(tool) => window.location.assign(tool.url)}
/>
```

## Sviluppo

Apri `index.html` tramite un server HTTP statico. La demo utilizza esclusivamente
dati fittizi e non naviga verso applicazioni esterne.
