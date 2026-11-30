import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = 'https://ohcpybwyzrynoccllylo.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_ebWHudG5hSC_EGyWimgmeg_SZwG23Se';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const PHOTO_EXTENSIONS = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const form = document.getElementById('lead-form');
const nameInput = document.getElementById('nome_completo');
const phoneInput = document.getElementById('whatsapp');
const specialtySelect = document.getElementById('especialidade');
const zonesContainer = document.getElementById('zones-container');
const photoInput = document.getElementById('foto_perfil');
const submitBtn = document.getElementById('submit-btn');
const submitFeedback = document.getElementById('submit-feedback');
const modal = document.getElementById('success-modal');
const closeModalBtn = document.getElementById('close-modal-btn');
const yearText = document.getElementById('year-text');

if (yearText) {
  yearText.textContent = `© ${new Date().getFullYear()} ResolveJá Manaus. Todos os direitos reservados.`;
}

function maskPhone(rawValue) {
  const digits = rawValue.replace(/\D/g, '').slice(0, 11);
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

phoneInput.addEventListener('input', (event) => {
  event.target.value = maskPhone(event.target.value);
});

zonesContainer.addEventListener('change', (event) => {
  const target = event.target;
  if (!(target instanceof HTMLInputElement) || target.type !== 'checkbox') return;

  const checkboxes = Array.from(zonesContainer.querySelectorAll('input[type="checkbox"]'));
  if (target.value === 'Toda Manaus' && target.checked) {
    checkboxes.forEach((box) => {
      if (box !== target) box.checked = false;
    });
  } else if (target.checked) {
    const todaManausBox = checkboxes.find((box) => box.value === 'Toda Manaus');
    if (todaManausBox) todaManausBox.checked = false;
  }
});

function setFieldError(fieldName, message = '') {
  const el = form.querySelector(`[data-error-for="${fieldName}"]`);
  if (el) el.textContent = message;
}

function clearAllErrors() {
  form.querySelectorAll('[data-error-for]').forEach((el) => {
    el.textContent = '';
  });
  submitFeedback.hidden = true;
  submitFeedback.textContent = '';
}

function readSelectedZones() {
  return Array.from(zonesContainer.querySelectorAll('input[type="checkbox"]:checked')).map(
    (box) => box.value,
  );
}

function validateInputs(photoFile) {
  clearAllErrors();
  let isValid = true;

  const nome = nameInput.value.trim();
  if (nome.length < 3) {
    setFieldError('nome_completo', 'Informe seu nome completo.');
    isValid = false;
  }

  const digits = phoneInput.value.replace(/\D/g, '');
  if (!/^929\d{8}$/.test(digits)) {
    setFieldError('whatsapp', 'Informe um celular válido com DDD 92 e 9 dígitos.');
    isValid = false;
  }

  if (!specialtySelect.value) {
    setFieldError('especialidade', 'Selecione sua especialidade principal.');
    isValid = false;
  }

  const zonas = readSelectedZones();
  if (zonas.length === 0) {
    setFieldError('zonas_atendimento', 'Selecione pelo menos uma zona de Manaus.');
    isValid = false;
  }

  if (photoFile) {
    if (!PHOTO_EXTENSIONS[photoFile.type]) {
      setFieldError('foto_perfil', 'Envie uma foto em JPG, PNG ou WebP.');
      isValid = false;
    } else if (photoFile.size > MAX_PHOTO_BYTES) {
      setFieldError('foto_perfil', 'A foto deve ter no máximo 5 MB.');
      isValid = false;
    }
  }

  return { isValid, nome, digits, zonas };
}

let submitting = false;

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (submitting) return;

  const photoFile = photoInput.files?.[0] ?? null;
  const { isValid, nome, digits, zonas } = validateInputs(photoFile);
  if (!isValid) return;

  submitting = true;
  submitBtn.disabled = true;
  submitBtn.textContent = 'SALVANDO SEU CADASTRO...';

  try {
    let fotoPerfil = null;

    if (photoFile) {
      const ext = PHOTO_EXTENSIONS[photoFile.type];
      const filePath = `${crypto.randomUUID()}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from('fotos-perfil')
        .upload(filePath, photoFile, { contentType: photoFile.type, upsert: false });

      if (uploadError) {
        submitFeedback.textContent =
          'Não conseguimos enviar sua foto agora. Tente outra imagem ou envie sem foto.';
        submitFeedback.hidden = false;
        return;
      }
      fotoPerfil = filePath;
    }

    const { error: insertError } = await supabase.from('prestadores').insert({
      nome_completo: nome,
      whatsapp: digits,
      especialidade: specialtySelect.value,
      zonas_atendimento: zonas,
      foto_perfil: fotoPerfil,
    });

    if (insertError) {
      submitFeedback.textContent =
        insertError.code === '23505'
          ? 'Este WhatsApp já está cadastrado. Aguarde nosso contato.'
          : 'Não conseguimos salvar seu cadastro agora. Tente novamente em instantes.';
      submitFeedback.hidden = false;
      return;
    }

    form.reset();
    modal.hidden = false;
  } catch {
    submitFeedback.textContent = 'Confira sua conexão e tente novamente.';
    submitFeedback.hidden = false;
  } finally {
    submitting = false;
    submitBtn.disabled = false;
    submitBtn.textContent = 'ENVIAR MEU CADASTRO →';
  }
});

closeModalBtn.addEventListener('click', () => {
  modal.hidden = true;
});
