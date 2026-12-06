import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
if (Capacitor.isNativePlatform()) {
  async function shareFile(path, data) {
    try {
      const result = await Filesystem.writeFile({path,data,directory:Directory.Cache,encoding:Encoding.UTF8});
      await Share.share({title:'Belivune export',url:result.uri,dialogTitle:'Save your private export'});
      return true;
    } catch { BV.toast('Export was not shared. Please try again.'); return false; }
    finally { await Filesystem.deleteFile({path,directory:Directory.Cache}).catch(()=>{}); }
  }
  BV.download = shareFile;
  BV.actions.export = async () => {
    if (await shareFile(`belivune-backup-${Store.dayKey()}.json`,BV.exportData())) {
      BV.commit(s=>{s.settings.lastBackup=new Date().toISOString()}); BV.refresh();
    }
  };
}
