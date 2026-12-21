'use client';
import Link from 'next/link';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {useRouter} from 'next/navigation';
import {createClient} from '@/lib/supabase/client';
export default function ResetPassword(){
 const router=useRouter();const initialized=useRef(false);const [ready,setReady]=useState(false);const [busy,setBusy]=useState(false);
 const [password,setPassword]=useState('');const [repeat,setRepeat]=useState('');const [error,setError]=useState('');
 useEffect(()=>{
  // React Strict Mode can run effects twice in development: a recovery code can only be used once.
  if(initialized.current)return;
  initialized.current=true;
  const supabase=createClient();
  async function verify(){
   try{
    const url=new URL(window.location.href);
    const hash=new URLSearchParams(url.hash.slice(1));
    const code=url.searchParams.get('code');
    const tokenHash=url.searchParams.get('token_hash');
    const accessToken=hash.get('access_token');
    const refreshToken=hash.get('refresh_token');
    if(url.searchParams.get('error')||hash.get('error'))throw new Error('Recovery link rejected');
    // createBrowserClient may already have exchanged the PKCE code during initialization.
    // Allow it to finish before attempting an exchange ourselves.
    let {data:{session}}=await supabase.auth.getSession();
    if(!session && code){
      const {data,error}=await supabase.auth.exchangeCodeForSession(code);
      if(error)throw error;
      session=data.session;
    }else if(!session && tokenHash){
      const {data,error}=await supabase.auth.verifyOtp({token_hash:tokenHash,type:'recovery'});
      if(error)throw error;
      session=data.session;
    }else if(!session && accessToken && refreshToken){
      const {data,error}=await supabase.auth.setSession({access_token:accessToken,refresh_token:refreshToken});
      if(error)throw error;
      session=data.session;
    }
    if(!session)throw new Error('Missing recovery session');
    const {data:{user},error}=await supabase.auth.getUser();
    if(error||!user)throw new Error('No verified user');
    window.history.replaceState({},'',url.pathname);
    setReady(true);
   }catch{
    setError('The recovery link could not be verified. Request a fresh link and open it in the same browser where you requested it.');
   }
  }
  void verify();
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
