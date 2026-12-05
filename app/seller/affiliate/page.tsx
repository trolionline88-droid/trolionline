import { redirect } from 'next/navigation';

// Program affiliate ditangguhkan sampai proses akun affiliate ditetapkan.
export default function SellerAffiliatePage(){
  redirect('/seller');
}
