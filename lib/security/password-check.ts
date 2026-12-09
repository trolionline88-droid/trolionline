export class PasswordCheckError extends Error {}

export async function assertPasswordNotBreached(password:string):Promise<void>{
  let response:Response;
  try{
    response=await fetch('/api/auth/check-password',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({password}),
      cache:'no-store'
    });
  }catch{
    throw new PasswordCheckError('Pemeriksaan keamanan kata sandi gagal terhubung. Coba kembali sebelum melanjutkan.');
  }
  if(!response.ok){
    throw new PasswordCheckError('Pemeriksaan keamanan kata sandi sedang tidak tersedia. Coba kembali nanti.');
  }
  const result=await response.json() as {compromised?:boolean};
  if(result.compromised){
    throw new PasswordCheckError('Kata sandi ini pernah ditemukan dalam kebocoran data. Gunakan kata sandi lain yang belum pernah dipakai.');
  }
}
