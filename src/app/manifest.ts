import type {MetadataRoute} from 'next';
export default function manifest():MetadataRoute.Manifest{return {name:'Cedar Lake Forms',short_name:'CLC Forms',description:'Cedar Lake Carpentry employee PO and VPO forms',start_url:'/dashboard',scope:'/',display:'standalone',background_color:'#f4f7f5',theme_color:'#225f4c',icons:[{src:'/icon.svg',sizes:'any',type:'image/svg+xml',purpose:'any'}]};}
