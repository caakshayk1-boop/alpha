import {Capacitor} from '@capacitor/core';
import {Filesystem,Directory,Encoding} from '@capacitor/filesystem';
import {Share} from '@capacitor/share';
if(Capacitor.isNativePlatform())window.tempoNativeExport=async text=>{
 const path='tempo-backup-'+Date.now()+'.json';
 try{const file=await Filesystem.writeFile({path,data:text,directory:Directory.Cache,encoding:Encoding.UTF8});await Share.share({title:'Tempo backup',url:file.uri,dialogTitle:'Save your Tempo backup'});}
 finally{await Filesystem.deleteFile({path,directory:Directory.Cache}).catch(()=>{});}
};
