export function normalizeOptionalPhone(value){
 const phone=String(value??'').trim();
 if(!phone)return '';
 const digits=phone.replace(/\D/g,'');
 if(!/^\+?[0-9\s().-]+$/.test(phone)||digits.length<7||digits.length>15){
  const error=new Error('Enter a valid phone number with 7–15 digits.');
  error.status=400;
  error.code='VALIDATION_ERROR';
  throw error;
 }
 return phone;
}

export function validateIndianMobile(value){
 const phone=String(value??'');
 if(!/^(?:\+91)?[6-9][0-9]{9}$/.test(phone)){
  const error=new Error('Enter a valid 10-digit Indian mobile number, optionally prefixed with +91.');
  error.status=400;
  error.code='VALIDATION_ERROR';
  throw error;
 }
 return phone;
}
