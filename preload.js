const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('meggerApi', {
  printToPdf: (opts) => ipcRenderer.invoke('megger:print-to-pdf', opts || {}),
  printHtmlToPdf: (opts) => ipcRenderer.invoke('megger:print-html-to-pdf', opts || {}),
  printHtml: (opts) => ipcRenderer.invoke('megger:print-html', opts || {}),
  pickImage: (opts) => ipcRenderer.invoke('megger:pick-image', opts || {}),
  pickImages: (opts) => ipcRenderer.invoke('megger:pick-image', Object.assign({}, opts || {}, { multiple: true })),
  registryGet: () => ipcRenderer.invoke('megger:registry-get'),
  registrySet: (entries) => ipcRenderer.invoke('megger:registry-set', { entries }),
  draftGet: () => ipcRenderer.invoke('megger:draft-get'),
  draftSet: (state) => ipcRenderer.invoke('megger:draft-set', { state }),
  draftFlushSync: (state) => ipcRenderer.sendSync('megger:draft-flush-sync', { state }),
  draftDelete: () => ipcRenderer.invoke('megger:draft-delete'),
  settingsGet: () => ipcRenderer.invoke('megger:settings-get'),
  settingsSet: (settings, customCables) => ipcRenderer.invoke('megger:settings-set', { settings, customCables }),
  archiveRecord: (args) => ipcRenderer.invoke('megger:archive-record', args || {}),
  archiveList: () => ipcRenderer.invoke('megger:archive-list'),
  archiveLoad: (fileName) => ipcRenderer.invoke('megger:archive-load', { fileName }),
  archiveDelete: (fileName) => ipcRenderer.invoke('megger:archive-delete', { fileName }),
  projectSave: (args) => ipcRenderer.invoke('megger:project-save', args || {}),
  projectOpen: () => ipcRenderer.invoke('megger:project-open'),
  exportCsv: (args) => ipcRenderer.invoke('megger:export-csv', args || {}),
  exportExcel: (args) => ipcRenderer.invoke('megger:export-excel', args || {}),
  openFolder: (target) => ipcRenderer.invoke('megger:open-folder', { target }),
  getAppInfo: () => ipcRenderer.invoke('megger:app-info'),
  checkUpdate: () => ipcRenderer.invoke('megger:update-check'),
  installUpdate: () => ipcRenderer.invoke('megger:update-install')
});
