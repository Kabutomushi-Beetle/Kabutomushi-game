importScripts('core.js');
onmessage = e => postMessage({ id: e.data.id, e: Core.makeFight(...e.data.a) });
