'use client';
import Link from 'next/link';
import {useState,type FormEvent} from 'react';
import {createClient} from '@/lib/supabase/client';
export default function ForgotPassword(){
 const [email,setEmail]=useState('');const [status,setStatus]=useState('');const [busy,setBusy]=useState(false);
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();setBusy(true);setStatus('');
  try{
   const {error}=await createClient().auth.resetPasswordForEmail(email.trim(),{redirectTo:window.location.origin+'/reset-password'});
   setStatus(error ? (error.status===429 || error.code==='over_email_send_rate_limit' ? 'Too many reset emails have been requested. Supabase has temporarily limited sending. Please try again after the restriction clears, rather than repeatedly clicking Send.' : 'Unable to send the reset email. Please contact the office if this continues.') : 'If an account exists for this email, a password reset link has been sent. Check your inbox.');
  }catch{setStatus('Unable to connect. Please try again.');}finally{setBusy(false);}
 }
 return <main style={{maxWidth:480}}><div className="panel"><div className="brand">CEDAR LAKE CARPENTRY</div><h1>Reset your password</h1><p>Enter your employee email address and we’ll send you a link to choose a new password.</p><form onSubmit={submit}><label htmlFor="email">Email</label><input id="email" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/><button disabled={busy} type="submit">{busy?'Sending…':'Send reset link'}</button>{status&&<p role="status">{status}</p>}</form><p><Link href="/login">Back to sign in</Link></p></div></main>;
}
