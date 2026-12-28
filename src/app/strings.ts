// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 BRF Tech. Part of filex-office-editor, the office editor
// app for filex (see README.md and NOTICE).
//
// The app page's own words (the editor has its own translations). English
// and Turkish, like the manifest.

import type { SaveRefusal, UiLang } from './config';

export interface Strings {
  opening: (name: string) => string;
  notInFilex: string;
  unsupported: (ext: string) => string;
  /** The document is in an encrypted folder (or is encrypted) and filex does not hand it over here. */
  encryptedNotHanded: string;
  openFailed: (reason: string) => string;
  saveFailed: (reason: string) => string;
  /** A save filex refused and said why (config.ts saveRefusal): nothing was
   *  written, the editor still holds the changes. */
  saveRefused: Record<SaveRefusal, string>;
  /** "Download as" or Print could not be written. */
  exportFailed: (reason: string) => string;
  /** The reason in those three when the converter (x2t) stopped on the document: `detail` is x2t's own words. */
  x2tStopped: (detail: string) => string;
  /** The reason when a conversion did not finish in time. */
  x2tTimeout: (seconds: number) => string;
  /** Print where filex cannot print yet: the PDF is handed over to print from the person's viewer. */
  printAsDownload: string;
  /** Something the editor offers that cannot be done here (a format x2t does not write, a server command). */
  notAvailable: string;
  /** On a phone: the button that leaves ONLYOFFICE's phone app (which reads only) for the editor, and its hint. */
  edit: string;
  editHint: string;
  /** On a phone, in the editor: the button back to the phone app, and its hint. */
  read: string;
  readHint: string;
  /** The switch between the two could not be made. */
  switchFailed: (reason: string) => string;
  /** Editing together (filex 0.56) could not be joined though filex offers it: the person edits alone. */
  aloneNow: (reason: string) => string;
  /** filex dropped this member (its page was unreachable a while): the editor was opened again in the session. */
  rejoined: string;
  /** An entry of the session did not check out: editing together stopped, the document opened again alone. */
  togetherBroken: string;
  /** The session's log is full: save, and the next opening starts a new session. */
  logFull: string;
  /** A change did not reach the others (filex refused it). */
  changeRefused: (code: string) => string;
  /** The notice ONLYOFFICE's terms ask for: whose work it is, that it is modified, where the source is. */
  legal: (o: LegalFacts) => string;
  /** The button in the corner of the editor that opens the notice (about.ts), and its panel's title. */
  legalLabel: string;
  /** The panel's close button. */
  close: string;
  /** A save of a format x2t cannot write (doc, xls, ppt...) went beside the file, under the name filex chose. */
  savedBeside: (name: string) => string;
  /** Someone changed the file since it was opened: the save went beside it as a conflict copy, as a Document Server's does. */
  savedConflict: (name: string) => string;
  /** A protected document: its password, asked before it opens; asked again when it was wrong. */
  passwordPrompt: string;
  passwordWrong: string;
  passwordOpen: string;
  passwordCancel: string;
  /** The person gave no password: the document does not open. */
  passwordNeeded: string;
  /** The connection to filex is lost; the editor goes on. */
  offline: string;
  /** The same, for a page that only follows the others. */
  offlineReading: string;
  /** It is back, and what was written meanwhile is with the others. */
  backOnline: string;
  /** A save that has to wait for the connection. */
  saveWaits: string;
  /** Closed without a connection: the changes stay in this browser. */
  keptForLater: string;
  signedOut: string;
  /** Another program (not filex's editors) has the file open: at the opening, and when coming back. */
  lockedElsewhere: string;
  lockedWaiting: string;
  /** The permission to write the file was taken back while it was open. */
  accessTaken: string;
  /** The session is over and the document could not be saved beside the file either. */
  stoppedHere: string;
}

const SOURCE = 'github.com/BRF-Tech/filex-office-editor';

export interface LegalFacts {
  /** ONLYOFFICE Docs' version and build the editor files are from. */
  version: string;
  build: number;
  /** ONLYOFFICE's source tag for them. */
  tag: string;
  /** This app's version ("0.0.0" for a build between releases). */
  app: string;
}

/** Where this exact version's source is: the release's tag, or the repository for a build between releases. */
export function sourceOf(app: string): string {
  return /^\d+\.\d+\.\d+$/.test(app) && app !== '0.0.0' ? `${SOURCE}/tree/v${app}` : SOURCE;
}

export const STRINGS: Record<UiLang, Strings> = {
  en: {
    opening: (name) => `Opening ${name}…`,
    notInFilex: 'This page is the office editor app for filex; it opens inside filex.',
    unsupported: (ext) => `This app does not open .${ext} files.`,
    encryptedNotHanded:
      'This document is encrypted, and filex does not hand it to this app here. Editing an encrypted document needs filex 0.56 or later and an administrator who allows it; until then filex opens it in its own viewer.',
    openFailed: (reason) => `The document could not be opened: ${reason}`,
    saveFailed: (reason) => `The document could not be saved: ${reason}`,
    saveRefused: {
      changed:
        'The file was changed after you opened it (someone saved it, or the password of its folder was changed), so your version was not saved over it. To keep your changes, download the document, then open it again.',
      vault_locked:
        'Someone else is writing to this vault right now, so the document was not saved. Your changes are still here: save again when they are done.',
      vault_lock_lost:
        "The vault's write lock ended before the save was finished, so nothing was saved. Your changes are still here: save again.",
    },
    exportFailed: (reason) => `The file could not be made: ${reason}`,
    x2tStopped: (detail) => `the converter stopped on this document (${detail})`,
    x2tTimeout: (seconds) => `the converter did not finish in ${seconds} seconds`,
    printAsDownload: 'filex cannot print from here yet: the PDF was handed to you to print from your PDF viewer.',
    notAvailable: 'That is not available in this editor.',
    edit: 'Edit',
    editHint: 'Edit this document (the phone view only reads)',
    read: 'Reading view',
    readHint: 'Back to the phone view (saves your changes first)',
    switchFailed: (reason) => `The view could not be changed: ${reason}`,
    aloneNow: (reason) => `Editing together with others is not possible right now (${reason}); you are editing this document alone.`,
    rejoined: "The connection to the people editing this document with you was lost; the document was opened again, with everybody's changes.",
    togetherBroken:
      'Editing together stopped: a change from the others could not be checked. The document was opened again as it was last saved; your changes that were already shared stay with the others.',
    logFull: 'This document has gathered as many shared changes as it can hold: save it, then open it again to go on editing together.',
    changeRefused: (code) => `A change did not reach the others (${code}).`,
    legal: (o) =>
      `Based on ONLYOFFICE Docs by Ascensio System SIA; this version may have been modified (Docs ${o.version}, build ${o.build}, ONLYOFFICE source tag ${o.tag}). ` +
      `Free software under the GNU AGPL version 3; source code: ${sourceOf(o.app)}. ` +
      'ONLYOFFICE® is a registered trademark of Ascensio System SIA; this app is not affiliated with or endorsed by it.',
    legalLabel: 'About this editor',
    close: 'Close',
    savedBeside: (name) => `This format cannot be written back, so your changes were saved beside it as ${name}; the original file is unchanged.`,
    savedConflict: (name) => `Someone changed this file after you opened it, so your version was saved beside it as ${name}; theirs is unchanged.`,
    passwordPrompt: 'This document is protected with a password. Enter it to open the document.',
    passwordWrong: 'That password is not right. Enter the password of this document.',
    passwordOpen: 'Open',
    passwordCancel: 'Cancel',
    passwordNeeded: 'the document is protected with a password',
    offline: 'No connection. You can go on writing; the others get your changes when it is back.',
    offlineReading: "No connection. The others' changes show again when it is back.",
    backOnline: 'The connection is back. Your changes are on their way to the others.',
    saveWaits: 'There is no connection, so the document was not saved. Your changes are still here and are sent when it is back.',
    keptForLater: 'There is no connection. Your last changes are kept in this browser and offered when you open the document here again.',
    signedOut: 'You were signed out. Sign in again in another tab; your changes are still here and are sent then.',
    lockedElsewhere: 'Another program has this file open, so it opens for reading only.',
    lockedWaiting: 'Another program has this file open. Your changes are still here and are sent when it closes the file.',
    accessTaken: 'You may no longer edit this document: your permission was taken back. What you wrote and is not saved stays on this screen until you close it; copy what you need.',
    stoppedHere: 'This document cannot be edited here any more. What is not saved stays on this screen until you close it; copy what you need, then open the file again.',
  },
  tr: {
    opening: (name) => `${name} açılıyor…`,
    notInFilex: "Bu sayfa filex'in ofis düzenleyici uygulamasıdır; filex'in içinde açılır.",
    unsupported: (ext) => `Bu uygulama .${ext} dosyalarını açmaz.`,
    encryptedNotHanded:
      "Bu belge şifreli ve filex onu burada bu uygulamaya vermiyor. Şifreli bir belgeyi düzenlemek için filex 0.56 ya da sonrası ve buna izin veren bir yönetici gerekir; o zamana kadar filex onu kendi görüntüleyicisinde açar.",
    openFailed: (reason) => `Belge açılamadı: ${reason}`,
    saveFailed: (reason) => `Belge kaydedilemedi: ${reason}`,
    saveRefused: {
      changed:
        'Dosya siz açtıktan sonra değişti (biri kaydetti ya da klasörünün parolası değiştirildi), bu yüzden sizin sürümünüz üzerine kaydedilmedi. Değişikliklerinizi korumak için belgeyi indirin, sonra yeniden açın.',
      vault_locked:
        'Şu anda bu kasaya başka biri yazıyor, bu yüzden belge kaydedilmedi. Değişiklikleriniz hâlâ burada: o bitirdiğinde yeniden kaydedin.',
      vault_lock_lost:
        'Kasanın yazma kilidi kayıt bitmeden sona erdi, bu yüzden hiçbir şey kaydedilmedi. Değişiklikleriniz hâlâ burada: yeniden kaydedin.',
    },
    exportFailed: (reason) => `Dosya hazırlanamadı: ${reason}`,
    x2tStopped: (detail) => `dönüştürücü bu belgede durdu (${detail})`,
    x2tTimeout: (seconds) => `dönüştürücü ${seconds} saniyede bitiremedi`,
    printAsDownload: "filex buradan henüz yazdıramıyor: PDF size verildi, PDF görüntüleyicinizden yazdırabilirsiniz.",
    notAvailable: 'Bu işlem bu düzenleyicide kullanılamıyor.',
    edit: 'Düzenle',
    editHint: 'Bu belgeyi düzenle (telefon görünümü yalnızca okur)',
    read: 'Okuma görünümü',
    readHint: 'Telefon görünümüne dön (önce değişikliklerinizi kaydeder)',
    switchFailed: (reason) => `Görünüm değiştirilemedi: ${reason}`,
    aloneNow: (reason) => `Şu anda başkalarıyla birlikte düzenlenemiyor (${reason}); bu belgeyi tek başınıza düzenliyorsunuz.`,
    rejoined: 'Bu belgeyi sizinle birlikte düzenleyenlerle bağlantı koptu; belge herkesin değişiklikleriyle yeniden açıldı.',
    togetherBroken:
      'Birlikte düzenleme durdu: diğerlerinden gelen bir değişiklik doğrulanamadı. Belge son kaydedildiği hâliyle yeniden açıldı; daha önce paylaşılan değişiklikleriniz diğerlerinde duruyor.',
    logFull: 'Bu belge tutabileceği kadar ortak değişiklik biriktirdi: kaydedin, sonra birlikte düzenlemeye devam etmek için yeniden açın.',
    changeRefused: (code) => `Bir değişiklik diğerlerine ulaşmadı (${code}).`,
    legal: (o) =>
      `Ascensio System SIA'nın ONLYOFFICE Docs'una dayanır; bu sürüm değiştirilmiş olabilir (Docs ${o.version}, yapı ${o.build}, ONLYOFFICE kaynak etiketi ${o.tag}). ` +
      `GNU AGPL sürüm 3 ile lisanslı özgür yazılımdır; kaynak kodu: ${sourceOf(o.app)}. ` +
      "ONLYOFFICE®, Ascensio System SIA'nın tescilli markasıdır; bu uygulama onunla bağlantılı değildir ve onun tarafından onaylanmamıştır.",
    legalLabel: 'Bu düzenleyici hakkında',
    close: 'Kapat',
    savedBeside: (name) => `Bu biçim geri yazılamıyor, bu yüzden değişiklikleriniz yanına ${name} olarak kaydedildi; özgün dosya değişmedi.`,
    savedConflict: (name) => `Bu dosya siz açtıktan sonra başka biri tarafından değiştirildi, bu yüzden sizin sürümünüz yanına ${name} olarak kaydedildi; onunki değişmedi.`,
    passwordPrompt: 'Bu belge parolayla korunuyor. Açmak için parolasını girin.',
    passwordWrong: 'Bu parola doğru değil. Belgenin parolasını girin.',
    passwordOpen: 'Aç',
    passwordCancel: 'Vazgeç',
    passwordNeeded: 'belge parolayla korunuyor',
    offline: 'Bağlantı yok. Yazmaya devam edebilirsiniz; bağlantı gelince değişiklikleriniz diğerlerine ulaşır.',
    offlineReading: 'Bağlantı yok. Bağlantı gelince diğerlerinin değişiklikleri yeniden görünür.',
    backOnline: 'Bağlantı geri geldi. Değişiklikleriniz diğerlerine gönderiliyor.',
    saveWaits: 'Bağlantı olmadığı için belge kaydedilmedi. Değişiklikleriniz hâlâ burada, bağlantı gelince gönderilecek.',
    keptForLater: 'Bağlantı yok. Son değişiklikleriniz bu tarayıcıda tutuluyor ve belgeyi burada yeniden açtığınızda size sunulacak.',
    signedOut: 'Oturumunuz kapandı. Başka bir sekmede yeniden giriş yapın; değişiklikleriniz hâlâ burada, o zaman gönderilecek.',
    lockedElsewhere: 'Bu dosya başka bir programda açık, bu yüzden yalnızca okumak için açıldı.',
    lockedWaiting: 'Bu dosya başka bir programda açık. Değişiklikleriniz hâlâ burada, o program dosyayı kapatınca gönderilecek.',
    accessTaken: 'Bu belgeyi artık düzenleyemezsiniz: izniniz geri alındı. Yazıp kaydedemedikleriniz siz kapatana kadar bu ekranda kalır; gerekenleri kopyalayın.',
    stoppedHere: 'Bu belge artık burada düzenlenemiyor. Kaydedilmemiş olanlar siz kapatana kadar bu ekranda kalır; gerekenleri kopyalayın, sonra dosyayı yeniden açın.',
  },
};
