update public.profiles p
set bank_name = d.bank_name,
    bank_account_number = d.bank_account_number,
    bank_account_name = d.bank_account_name
from public.seller_registration_details d
where p.id = d.seller_id
  and p.id = 'c2996f6b-73c6-4cd5-b813-ea633544df5e'
  and nullif(trim(d.bank_name),'') is not null
  and nullif(trim(d.bank_account_number),'') is not null
  and nullif(trim(d.bank_account_name),'') is not null;
