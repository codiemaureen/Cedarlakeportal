'use client';
import Link from 'next/link';
import {useEffect,useState,type FormEvent} from 'react';
import {useRouter} from 'next/navigation';
import {createClient} from '@/lib/supabase/client';
export default function ResetPassword(){
 const router=useRouter();const [ready,setReady]=useState(false);const [busy,setBusy]=useState(false);
 const [password,setPassword]=useState('');const [repeat,setRepeat]=useState('');const [error,setError]=useState('');
 useEffect(()=>{
  let cancelled=false;
  const supabase=createClient();
  async function verify(){
   try{
    const url=new URL(window.location.href);
    const hash=new URLSearchParams(url.hash.slice(1));
    const code=url.searchParams.get('code');
    const tokenHash=url.searchParams.get('token_hash');
    const accessToken=hash.get('access_token'),refreshToken=hash.get('refresh_token');
    if(url.searchParams.get('error')||hash.get('error'))throw new Error('This reset link is invalid or expired.');
    if(code){const {error}=await supabase.auth.exchangeCodeForSession(code);if(error)throw error;}
    else if(tokenHash){const {error}=await supabase.auth.verifyOtp({token_hash:tokenHash,type:'recovery'});if(error)throw error;}
    else if(accessToken&&refreshToken){const {error}=await supabase.auth.setSession({access_token:accessToken,refresh_token:refreshToken});if(error)throw error;}
    const {data:{user},error}=await supabase.auth.getUser();
    if(error||!user)throw new Error('This link is no longer valid. Request another password reset.');
    // Remove one-time credentials from the address bar.
    window.history.replaceState({},'',url.pathname);
    if(!cancelled)setReady(true);
   }catch{if(!cancelled)setError('The password reset link is invalid or expired. Please request a new link.');}
  }
  void verify();return()=>{cancelled=true;};
 },[]);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();setError('');if(password.length<12){setError('Use a password of at least 12 characters.');return;}
  if(password!==repeat){setError('Passwords do not match.');return;}
  setBusy(true);try{
   const {error}=await createClient().auth.updateUser({password});
   if(error)throw error;
   await createClient().auth.signOut();
   router.replace('/login?reset=success');router.refresh();
  }catch{setError('Could not update your password. Please request a new reset link.');}finally{setBusy(false);}
 }
 return <main style={{maxWidth:480}}><div className="panel"><div className="brand">CEDAR LAKE CARPENTRY</div><h1>Choose a new password</h1>{error&&<p role="alert" className="alert">{error}</p>}{ready?<form onSubmit={submit}><label htmlFor="newpass">New password</label><input id="newpass" type="password" minLength={12} autoComplete="new-password" required value={password} onChange={e=>setPassword(e.target.value)}/><label htmlFor="repeat">Confirm new password</label><input id="repeat" type="password" minLength={12} autoComplete="new-password" required value={repeat} onChange={e=>setRepeat(e.target.value)}/><button disabled={busy}>{busy?'Saving…':'Save new password'}</button></form>:!error?<p>Checking your password reset link…</p>:null}<p><Link href="/forgot-password">Request a new link</Link></p></div></main>;
}
