import { NextResponse } from 'next/server';
import { createClient } from '../../../../../lib/supabase/server';
import { createAdminClient } from '../../../../../lib/supabase/admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type MengantarAddressResponse = { success?: boolean; message?: string; data?: { _id?: string } };
type MengantarSavedAddress = {
  _id?: string;
  PICKUP_AUTOFILL?: string;
  PICKUP_ADDRESS?: string;
  PICKUP_PIC_PHONE?: string;
};

function safeProviderMessage(message: unknown, apiKey: string) {
  if (typeof message !== 'string') return '';
  return message.trim().replaceAll(apiKey, '[disembunyikan]').replace(/https?:\/\/\S+/gi, '[alamat API]').slice(0, 180);
}

export async function POST(request: Request) {
  try {
    const session = await createClient();
    const { data: { user } } = await session.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
    const { data: isAdmin, error: adminError } = await session.rpc('current_user_is_admin');
    const adminAccess = !adminError && isAdmin === true;

    const body = await request.json().catch(() => null) as { warehouseId?: unknown } | null;
    const warehouseId = typeof body?.warehouseId === 'string' ? body.warehouseId : '';
    if (!/^[0-9a-f-]{36}$/i.test(warehouseId)) return NextResponse.json({ error: 'Gudang tidak valid.' }, { status: 400 });

    const apiKey = process.env.MENGANTAR_API_KEY;
    if (!apiKey) return NextResponse.json({ error: 'API Key Mengantar belum dikonfigurasi.' }, { status: 503 });

    const admin = createAdminClient();
    const { data: warehouse, error: lookupError } = await admin.from('warehouses')
      .select('id,owner_id,name,address,province,city,district,village,postal_code,address_region_id,phone,pic_name,mengantar_address_id,is_active')
      .eq('id', warehouseId).maybeSingle();
    if (lookupError) {
      console.error('Mengantar warehouse lookup failed', { code: lookupError.code, message: lookupError.message });
      return NextResponse.json({ error: 'Database gagal membaca data gudang (kode ' + (lookupError.code || 'tanpa-kode') + '). Silakan coba kembali; jika berulang, hubungi admin.' }, { status: 500 });
    }
    if (!warehouse) {
      console.warn('Mengantar warehouse lookup returned no row', { warehouseId });
      return NextResponse.json({ error: 'Data gudang tidak ditemukan. Muat ulang halaman Gudang Saya lalu coba kembali.' }, { status: 404 });
    }
    if (!adminAccess && warehouse.owner_id !== user.id) {
      return NextResponse.json({ error: 'Anda tidak memiliki akses ke gudang ini.' }, { status: 404 });
    }
    if (!adminAccess) {
      const { data: seller } = await admin.from('profiles')
        .select('seller_status,membership_status,membership_expires_at')
        .eq('id', user.id).maybeSingle();
      if (!seller || seller.seller_status !== 'active' || seller.membership_status !== 'active' ||
          !seller.membership_expires_at || new Date(seller.membership_expires_at) <= new Date()) {
        return NextResponse.json({ error: 'Masa keanggotaan seller tidak aktif. Perpanjang terlebih dahulu untuk menyinkronkan pickup.' }, { status: 403 });
      }
    }
    const postalCode = String(warehouse.postal_code || '').trim();
    const addressPostalCodes = [...(warehouse.address || '').matchAll(/(?:kode\s*pos|postal\s*code)\s*[:#-]?\s*(\d{5})/gi)].map((match) => match[1]);
    const missingFields = [
      !warehouse.is_active ? 'status supplier/gudang harus aktif' : '',
      !warehouse.address?.trim() ? 'alamat jalan' : '',
      !warehouse.province?.trim() ? 'provinsi' : '',
      !warehouse.city?.trim() ? 'kota/kabupaten' : '',
      !warehouse.district?.trim() ? 'kecamatan' : '',
      !warehouse.village?.trim() ? 'kelurahan/desa' : '',
      !/^\d{5}$/.test(postalCode) ? 'kode pos 5 angka' : '',
      !warehouse.pic_name?.trim() ? 'nama PIC' : '',
      !warehouse.phone?.trim() ? 'nomor telepon' : '',
      !warehouse.address_region_id ? 'ID tujuan Mengantar belum terpilih/tersimpan' : !/^[a-f0-9]{24}$/i.test(warehouse.address_region_id) ? 'ID tujuan Mengantar tidak valid' : '',
    ].filter(Boolean);
    if (missingFields.length) {
      return NextResponse.json({
        error: 'Pickup belum dapat disinkronkan. Data yang perlu diperbaiki: ' + missingFields.join(', ') + '.',
        missingFields,
        needsMengantarDestination: !warehouse.address_region_id || !/^[a-f0-9]{24}$/i.test(warehouse.address_region_id),
      }, { status: 400 });
    }
    const mismatchedPostalCode = addressPostalCodes.find((value) => value !== postalCode);
    if (mismatchedPostalCode) {
      return NextResponse.json({
        error: 'Kode pos pada alamat jalan (' + mismatchedPostalCode + ') berbeda dengan kode pos wilayah yang dipilih (' + postalCode + '). Perbaiki alamat gudang sebelum mendaftarkan pickup agar kurir tidak diarahkan ke wilayah yang salah.',
      }, { status: 400 });
    }

    const endpoint = new URL('https://api-public.mengantar.com/api/public/' + encodeURIComponent(apiKey) + '/address');
    const normalizedPhone = warehouse.phone.replace(/\D/g, '');
    const normalizePhone = (value: string) => {
      const digits = value.replace(/\D/g, '');
      return digits.startsWith('62') ? '0' + digits.slice(2) : digits;
    };
    let pickupAddressId = warehouse.mengantar_address_id || '';
    const payload: Record<string, string> = {
      PICKUP_AUTOFILL: warehouse.address_region_id,
      PICKUP_ADDRESS: warehouse.address,
      PICKUP_PIC_PHONE: normalizedPhone,
      PICKUP_PIC: warehouse.pic_name,
      PICKUP_NAME: warehouse.name,
    };

    // Mengantar documents both creation and edits on POST /address.
    // An existing address is updated by including its _id in the request body.
    if (pickupAddressId) {
      const updateResponse = await fetch(endpoint, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, _id: pickupAddressId }),
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
      });
      const updated = await updateResponse.json().catch(() => null) as MengantarAddressResponse | null;
      if (!updateResponse.ok || !updated?.success) {
        const providerMessage = safeProviderMessage(updated?.message, apiKey);
        console.error('Mengantar pickup address update failed', { status: updateResponse.status, message: providerMessage || 'invalid provider response' });
        return NextResponse.json({ error: 'Pembaruan alamat pickup Mengantar gagal (HTTP ' + updateResponse.status + '). ' + (providerMessage || 'Respons layanan tidak valid.') }, { status: 502 });
      }
      pickupAddressId = typeof updated.data?._id === 'string' ? updated.data._id : pickupAddressId;
    } else {
      const listResponse = await fetch(endpoint, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
      });
      const saved = await listResponse.json().catch(() => null) as { success?: boolean; message?: string; data?: MengantarSavedAddress[] } | null;
      if (!listResponse.ok || !saved?.success || !Array.isArray(saved.data)) {
        const providerMessage = safeProviderMessage(saved?.message, apiKey);
        console.error('Mengantar pickup list lookup failed', { status: listResponse.status, message: providerMessage || 'invalid provider response' });
        return NextResponse.json({ error: 'Daftar pickup Mengantar belum dapat diperiksa (HTTP ' + listResponse.status + '). ' + (providerMessage || 'Respons layanan tidak valid.') + ' Sinkronisasi dihentikan agar tidak membuat alamat ganda.' }, { status: 502 });
      }
      const sameAddress = saved.data.find((item) =>
        typeof item._id === 'string' &&
        item.PICKUP_AUTOFILL === warehouse.address_region_id &&
        (item.PICKUP_ADDRESS || '').trim().toLocaleLowerCase('id-ID') === warehouse.address.trim().toLocaleLowerCase('id-ID') &&
        normalizePhone(item.PICKUP_PIC_PHONE || '') === normalizePhone(normalizedPhone)
      );
      if (sameAddress?._id) {
        // Reuse an exact existing provider address; do not create a duplicate.
        pickupAddressId = sameAddress._id;
      } else {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          cache: 'no-store',
          signal: AbortSignal.timeout(15000),
        });
        const result = await response.json().catch(() => null) as MengantarAddressResponse | null;
        if (!response.ok || !result?.success || typeof result.data?._id !== 'string') {
          const providerMessage = safeProviderMessage(result?.message, apiKey);
          console.error('Mengantar pickup address registration failed', { status: response.status, message: providerMessage || 'invalid provider response' });
          return NextResponse.json({ error: 'Pendaftaran pickup Mengantar gagal (HTTP ' + response.status + '). ' + (providerMessage || 'Respons layanan tidak valid.') }, { status: 502 });
        }
        pickupAddressId = result.data._id;
      }
    }
    if (!pickupAddressId) {
      return NextResponse.json({ error: 'Mengantar tidak mengembalikan ID alamat pickup yang valid.' }, { status: 502 });
    }

    const { error: saveError } = await admin.from('warehouses')
      .update({ mengantar_address_id: pickupAddressId })
      .eq('id', warehouse.id);
    if (saveError) {
      console.error('Mengantar pickup address id save failed', saveError.message);
      return NextResponse.json({ error: 'Alamat berhasil didaftarkan, tetapi ID pickup belum tersimpan di TROLIONLINE.' }, { status: 500 });
    }

    return NextResponse.json({ ok: true, warehouseId, pickupAddressRegistered: true, pickupAddressId });
  } catch (error) {
    console.error('Mengantar pickup address registration error', error);
    return NextResponse.json({ error: 'Layanan pendaftaran alamat pickup sedang bermasalah.' }, { status: 502 });
  }
}
