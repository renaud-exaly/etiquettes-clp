/* Pilote Katasymbol T50M Pro (famille Supvan T50/T80).
 *
 * Protocole reconstitué à partir de KatasymbolEditor 1.1.1 (application officielle) :
 *  - USB : périphérique HID (vendorId 0x1820), rapports de 64 octets, report ID 0.
 *  - Commande : [C0 40 valeurHaut valeurBas index 00 08 00 (valeur2Haut valeur2Bas)].
 *  - Réponse : rapport dont les octets 1 à 8 sont l'état de l'imprimante.
 *  - Image : lignes de points (1 bit / point), découpées en tampons de 4096 octets
 *    avec un en-tête de 14 octets, puis compressées en LZMA.
 */
(function () {
  'use strict';

  const VENDOR_ID = 0x1820; // SUPVAN
  const MODELS = { 0x2070: 'T50M', 0x2072: 'T50M Plus', 0x2073: 'T50M Pro', 0x2076: 'T50M Pro', 0x2075: 'T80M', 0x2078: 'T80M Pro', 0x207a: 'T80M Pro', 0x2077: 'T50i' };

  const CMD = {
    BUF_FULL: 0x10,
    INQUIRY: 0x11,
    CHECK_DEVICE: 0x12,
    START_PRINT: 0x13,
    STOP_PRINT: 0x14,
    RETURN_MAT: 0x30,
    NEXTFRM_BULK: 0x5c,
    SET_RFID: 0x5d,
  };

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function parseStatus(d) {
    const b = new Uint8Array(8);
    for (let i = 0; i < 8; i++) b[i] = d[i + 1] || 0;
    return {
      bufFull: !!(b[0] & 0x01),
      labelReadError: !!(b[0] & 0x02),
      labelEmpty: !!(b[0] & 0x04),
      labelUnknown: !!(b[0] & 0x08),
      labelBadlyLoaded: !!(b[0] & 0x10),
      checkLabelStock: !!(b[0] & 0x20),
      lowBattery: !!(b[0] & 0x40),
      busy: !!(b[1] & 0x04),
      headHot: !!(b[1] & 0x08),
      coverOpen: !!(b[2] & 0x08),
      usb: !!(b[2] & 0x10),
      printing: !!(b[2] & 0x40),
      charging: !!(b[3] & 0x80),
      pageCount: b[4] | (b[5] << 8),
      raw: Array.from(d.slice(0, 12)),
    };
  }

  function fatalError(st) {
    if (st.coverOpen) return 'Le capot de l’imprimante est ouvert : refermez-le.';
    if (st.labelBadlyLoaded) return 'Le rouleau d’étiquettes est mal installé.';
    if (st.labelReadError) return 'Aucun rouleau d’étiquettes détecté.';
    if (st.labelEmpty) return 'Le rouleau d’étiquettes est vide.';
    if (st.headHot) return 'La tête d’impression est trop chaude : attendez un peu.';
    return null;
  }

  // ------------------------------------------------------------------ transports
  class HidTransport {
    constructor(device) {
      this.device = device;
      this.kind = 'usb';
      this.queue = [];
      this.waiters = [];
      this._onReport = (e) => {
        const v = e.data;
        const d = new Uint8Array(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength));
        if (this.waiters.length) this.waiters.shift()(d);
        else this.queue.push(d);
      };
      device.addEventListener('inputreport', this._onReport);
    }
    get name() {
      return 'Katasymbol ' + (MODELS[this.device.productId] || this.device.productName || 'USB');
    }
    get connected() { return this.device.opened; }
    async open() { if (!this.device.opened) await this.device.open(); }
    async close() {
      this.device.removeEventListener('inputreport', this._onReport);
      if (this.device.opened) await this.device.close();
    }
    flush() { this.queue.length = 0; }
    async write(bytes) {
      for (let off = 0; off < bytes.length; off += 64) {
        const m = new Uint8Array(64);
        m.set(bytes.subarray(off, Math.min(off + 64, bytes.length)));
        await this.device.sendReport(0, m);
      }
    }
    read(timeout = 3000) {
      if (this.queue.length) return Promise.resolve(this.queue.shift());
      return new Promise((resolve, reject) => {
        const w = (d) => { clearTimeout(t); resolve(d); };
        const t = setTimeout(() => {
          const i = this.waiters.indexOf(w);
          if (i >= 0) this.waiters.splice(i, 1);
          reject(new Error('L’imprimante ne répond pas.'));
        }, timeout);
        this.waiters.push(w);
      });
    }
  }

  // Bluetooth : expérimental. Le protocole BLE de Supvan n'est pas documenté ;
  // on cherche un service série et on y envoie les mêmes commandes.
  const BLE_SERVICES = [
    0xff00, 0xffe0, 0xfff0, 0xae30, 0xaf30, 0xffb0, 0xfee7, 0x18f0, 0xff10, 0xfe95, 0xffd0, 0xfd00,
    '49535343-fe7d-4ae5-8fa9-9fafd205e455',
    '6e400001-b5a3-f393-e0a9-e50e24dcca9e',
    'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
    '0000ff00-0000-1000-8000-00805f9b34fb',
  ];

  class BleTransport {
    constructor(device, log) {
      this.device = device;
      this.kind = 'bluetooth';
      this.log = log || (() => {});
      this.queue = [];
      this.waiters = [];
      this.writeChar = null;
      this.notifyChar = null;
      this.chunk = 20;
      this.pad64 = false;
    }
    get name() { return (this.device.name || 'Imprimante') + ' (Bluetooth)'; }
    get connected() { return !!(this.device.gatt && this.device.gatt.connected); }
    async open() {
      const server = await this.device.gatt.connect();
      const services = await server.getPrimaryServices();
      const found = [];
      for (const s of services) {
        const chars = await s.getCharacteristics();
        for (const c of chars) {
          const p = c.properties;
          found.push(`${s.uuid} / ${c.uuid} [${['read', 'write', 'writeWithoutResponse', 'notify', 'indicate'].filter((k) => p[k]).join(',')}]`);
          if (!this.writeChar && (p.writeWithoutResponse || p.write)) this.writeChar = c;
          if (!this.notifyChar && (p.notify || p.indicate)) this.notifyChar = c;
        }
      }
      this.log('Services Bluetooth : ' + (found.join(' | ') || 'aucun service accessible'));
      if (!this.writeChar || !this.notifyChar) throw new Error('Aucun canal d’écriture/notification trouvé sur l’imprimante.');
      this.notifyChar.addEventListener('characteristicvaluechanged', (e) => {
        const v = e.target.value;
        const d = new Uint8Array(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength));
        this.log('BLE ← ' + Array.from(d).map((x) => x.toString(16).padStart(2, '0')).join(' '));
        if (this.waiters.length) this.waiters.shift()(d);
        else this.queue.push(d);
      });
      await this.notifyChar.startNotifications();
    }
    async close() { if (this.connected) this.device.gatt.disconnect(); }
    flush() { this.queue.length = 0; }
    async write(bytes) {
      let data = bytes;
      if (this.pad64 && data.length % 64) { data = new Uint8Array(Math.ceil(data.length / 64) * 64); data.set(bytes); }
      for (let off = 0; off < data.length; off += this.chunk) {
        const part = data.slice(off, off + this.chunk);
        if (this.writeChar.properties.writeWithoutResponse) await this.writeChar.writeValueWithoutResponse(part);
        else await this.writeChar.writeValue(part);
      }
    }
    read(timeout = 3000) { return HidTransport.prototype.read.call(this, timeout); }
  }

  // ------------------------------------------------------------------ encodage image
  /** Convertit un bitmap (1 = noir) en lignes d'impression.
   *  bitmap: Uint8Array w*h ; la largeur w est en travers de la tête, h dans le sens du papier. */
  function bitmapToLines(bitmap, w, h, rotate180) {
    const bpl = Math.ceil(w / 8);
    const out = new Uint8Array(bpl * h);
    for (let line = 0; line < h; line++) {
      const y = rotate180 ? h - 1 - line : line;
      for (let p = 0; p < w; p++) {
        // Orientation de KatasymbolEditor : le point 0 de la tête correspond au bord droit de l'image.
        const x = rotate180 ? p : w - 1 - p;
        if (bitmap[y * w + x]) out[line * bpl + (p >> 3)] |= 1 << (p & 7);
      }
    }
    return { lines: out, bpl, count: h };
  }

  function lzma(bytes) {
    const r = self.LZMA.compress(bytes, 9);
    return Uint8Array.from(r, (v) => v & 0xff);
  }

  /** Construit les paquets compressés d'une page (une étiquette). */
  function encodePage(lines, bpl, count, { density = 4, paperType = 1, lastPage = true } = {}) {
    const BUF = 4096;
    const nMax = Math.floor((BUF - 22) / bpl);
    const nBuf = Math.ceil(count / nMax);
    const buffers = [];
    for (let i = 0; i < nBuf; i++) {
      const buf = new Uint8Array(BUF);
      const last = i === nBuf - 1;
      const cols = last ? count - nMax * i : nMax;
      buf[2] = (i === 0 ? 0x02 : 0) | (last ? 0x04 : 0) | (last && lastPage ? 0x08 : 0);
      buf[3] = ((paperType & 0x03) << 6) | ((density & 0x0f) << 2);
      buf[4] = cols & 0xff;
      buf[5] = (cols >> 8) & 0xff;
      buf[6] = bpl & 0xff;
      buf[8] = 1; // marge avant
      buf[10] = 1;
      buf.set(lines.subarray(nMax * i * bpl, nMax * i * bpl + cols * bpl), 14);
      const len = cols * bpl + 14;
      let sum = 0;
      for (let j = 2; j < 14; j++) sum += buf[j];
      for (let k = 0; k < Math.floor(len / 256); k++) sum += buf[(k + 1) * 256 - 1];
      buf[0] = sum & 0xff;
      buf[1] = (sum >> 8) & 0xff;
      buffers.push(buf);
    }
    const single = buffers.map(lzma);
    const total = single.reduce((a, b) => a + b.length, 0);
    if (total <= 4000) {
      const all = new Uint8Array(BUF * buffers.length);
      buffers.forEach((b, i) => all.set(b, i * BUF));
      const combined = lzma(all);
      if (combined.length <= BUF) return [combined];
    }
    return single;
  }

  /** Données « étiquette personnalisée » (rouleaux sans puce, ex. Phomemo) :
   *  largeur en travers de la tête, longueur dans le sens du papier, espace entre étiquettes. */
  function customLabelData(widthMm, lengthMm, gapMm, paperType = 1) {
    const d = new Uint8Array(80);
    d.set([0x30, 0, 0, 0, 0, 0, 0], 0); // UUID « 30000… » = étiquette personnalisée
    const sn = 30000;
    d[24] = sn & 0xff; d[25] = sn >> 8;
    d[26] = paperType; // 1 = étiquettes prédécoupées (avec espace)
    d[27] = Math.min(50, Math.round(widthMm));
    d[28] = Math.min(120, Math.round(lengthMm));
    d[29] = 1;
    d[30] = Math.round(gapMm);
    d[31] = 0;
    const total = 480; d[32] = total & 0xff; d[33] = (total >> 8) & 0xff;
    const heat5 = 1700, heat40 = 1200;
    d[36] = heat5 & 0xff; d[37] = heat5 >> 8;
    d[38] = heat40 & 0xff; d[39] = heat40 >> 8;
    d[69] = 2; // index de chauffe
    return d;
  }

  // ------------------------------------------------------------------ imprimante
  class SupvanPrinter {
    constructor(transport, log) {
      this.t = transport;
      this.log = log || (() => {});
      this.busy = false;
    }
    get name() { return this.t.name; }
    get kind() { return this.t.kind; }
    get connected() { return this.t.connected; }

    async cmd(index, value = 0, value2 = null, timeout = 3000) {
      const d = new Uint8Array(value2 === null ? 8 : 10);
      d.set([0xc0, 0x40, (value >> 8) & 0xff, value & 0xff, index, 0x00, 0x08, 0x00]);
      if (value2 !== null) { d[8] = (value2 >> 8) & 0xff; d[9] = value2 & 0xff; }
      this.t.flush();
      await this.t.write(d);
      return this.t.read(timeout);
    }
    async status() { return parseStatus(await this.cmd(CMD.INQUIRY)); }

    async materialInfo() {
      const r = await this.cmd(CMD.RETURN_MAT);
      const hex = [];
      for (let i = 1; i < 8 && r[i]; i++) hex.push(r[i].toString(16).padStart(2, '0'));
      let serial = '';
      for (let i = 40; i < 56 && r[i]; i++) serial += String.fromCharCode(r[i]);
      return { uuid: hex.join('').padEnd(14, '0'), labelCode: r[16] | (r[17] << 8), paperType: r[18], gap: r[21], serial, status: parseStatus(r) };
    }

    async setCustomLabel(widthMm, lengthMm, gapMm) {
      const data = customLabelData(widthMm, lengthMm, gapMm);
      await this.cmd(CMD.SET_RFID, data.length);
      this.t.flush();
      await this.t.write(data);
      await this.t.read(3000);
    }

    /** pages : liste de listes de paquets compressés (une liste par étiquette). */
    async print(pages, { label, onProgress } = {}) {
      if (this.busy) throw new Error('Une impression est déjà en cours.');
      this.busy = true;
      try {
        if (label && label.custom) {
          await this.setCustomLabel(label.width, label.length, label.gap);
          this.log(`Étiquette personnalisée envoyée : ${label.width}×${label.length} mm, espace ${label.gap} mm`);
        }
        let st = parseStatus(await this.cmd(CMD.CHECK_DEVICE));
        for (let i = 0; i < 40; i++) {
          st = await this.status();
          if (!st.busy) break;
          await sleep(500);
        }
        if (st.busy) throw new Error('L’imprimante reste occupée.');
        const err = fatalError(st);
        if (err) throw new Error(err);
        if (st.printing) throw new Error('L’imprimante est déjà en train d’imprimer.');
        if (st.lowBattery) this.log('Batterie faible.');

        await this.cmd(CMD.START_PRINT, 1);
        const startCount = st.pageCount;
        for (let p = 0; p < pages.length; p++) {
          const chunks = pages[p];
          const speed = chunks.length > 1 ? 20 : 60;
          for (const chunk of chunks) {
            const t0 = Date.now();
            for (;;) {
              st = await this.status();
              const e = fatalError(st);
              if (e) throw new Error(e);
              if (!st.bufFull) break;
              if (Date.now() - t0 > 60000) throw new Error('L’imprimante ne libère pas sa mémoire.');
              await sleep(40);
            }
            await this.cmd(CMD.NEXTFRM_BULK, chunk.length);
            this.t.flush();
            await this.t.write(chunk);
            await this.t.read(8000);
            await sleep(50);
            await this.cmd(CMD.BUF_FULL, chunk.length, speed);
            await sleep(100);
          }
          if (onProgress) onProgress({ sent: p + 1, total: pages.length });
        }
        // Attendre la fin physique de l'impression.
        const deadline = Date.now() + 20000 + pages.length * 6000;
        while (Date.now() < deadline) {
          await sleep(400);
          st = await this.status();
          const e = fatalError(st);
          if (e) throw new Error(e);
          if (onProgress) onProgress({ sent: pages.length, total: pages.length, printed: Math.max(0, st.pageCount - startCount) });
          if (!st.printing) break;
        }
        return st;
      } finally {
        this.busy = false;
      }
    }

    async stop() {
      try { await this.cmd(CMD.STOP_PRINT); } catch (e) { /* ignore */ }
    }

    async close() { await this.t.close(); }
  }

  // ------------------------------------------------------------------ connexion
  async function grantedUsb() {
    if (!('hid' in navigator)) return null;
    const devs = await navigator.hid.getDevices();
    return devs.find((d) => d.vendorId === VENDOR_ID) || null;
  }

  async function connectUsb({ ask = true, log } = {}) {
    if (!('hid' in navigator)) throw new Error('Ce navigateur ne gère pas l’USB (WebHID). Ouvrez l’app dans Google Chrome.');
    let dev = await grantedUsb();
    if (!dev && ask) {
      const list = await navigator.hid.requestDevice({ filters: [{ vendorId: VENDOR_ID }] });
      dev = list[0];
    }
    if (!dev) return null;
    const t = new HidTransport(dev);
    await t.open();
    return new SupvanPrinter(t, log);
  }

  async function connectBluetooth({ log } = {}) {
    if (!navigator.bluetooth) throw new Error('Ce navigateur ne gère pas le Bluetooth (Web Bluetooth). Utilisez Google Chrome.');
    const dev = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: BLE_SERVICES });
    const t = new BleTransport(dev, log);
    await t.open();
    return new SupvanPrinter(t, log);
  }

  self.Katasymbol = { connectUsb, connectBluetooth, grantedUsb, bitmapToLines, encodePage, parseStatus, customLabelData, CMD, VENDOR_ID };
})();
