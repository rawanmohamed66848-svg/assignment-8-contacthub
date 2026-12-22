const $ = (id) => document.getElementById(id);
const modal = $("modal"), form = $("form");
const fields = ["fullName", "phone", "email", "address", "group", "notes"];

let contacts = JSON.parse(localStorage.getItem("contacts")) || [];
let editId = null;
let photo = "";

// يمنع إن النص المكتوب يتنفذ كـ HTML
const safe = (text) =>
  String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// الرسالة بتظهر جوه الـ dialog لو مفتوح عشان متستخباش وراه
const alertBox = (icon, title, text) =>
  Swal.fire({ icon, title, text, target: modal.open ? modal : document.body });

const initials = (name) =>
  name.split(/\s+/).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
const avatar = (c, size = "") =>
  `<span class="avatar ${size}">${c.photo ? `<img src="${c.photo}" alt="">` : safe(initials(c.fullName))}</span>`;

function showPreview() {
  $("preview").innerHTML = photo
    ? `<img src="${photo}" alt="">`
    : '<i class="fa-solid fa-user"></i>';
}

function openForm(contact) {
  form.reset();
  editId = contact ? contact.id : null;
  photo = contact ? contact.photo : "";
  if (contact) {
    fields.forEach((f) => ($(f).value = contact[f]));
    $("favorite").checked = contact.favorite;
    $("emergency").checked = contact.emergency;
  }
  $("modalTitle").textContent = contact ? "Edit Contact" : "Add New Contact";
  showPreview();
  modal.showModal();
}

// بيرجع أول غلطة يلاقيها
function validate(c) {
  if (!c.fullName) return ["Missing Name", "Please enter a name!", "fullName"];
  if (!/^[A-Za-z\u0600-\u06FF ]{2,50}$/.test(c.fullName))
    return ["Invalid Name", "Name should contain only letters and spaces (2-50 characters).", "fullName"];
  if (!c.phone) return ["Missing Phone", "Please enter a phone number!", "phone"];
  if (!/^(\+2)?01[0125]\d{8}$/.test(c.phone))
    return ["Invalid Phone", "Please enter a valid Egyptian phone number (e.g., 01012345678).", "phone"];
  if (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email))
    return ["Invalid Email", "Please enter a valid email address.", "email"];
  const twin = contacts.find((x) => x.phone === c.phone && x.id !== editId);
  if (twin) return ["Duplicate Phone", `This number belongs to ${twin.fullName}.`, "phone"];
  return null;
}

function save() {
  try {
    localStorage.setItem("contacts", JSON.stringify(contacts));
  } catch {
    alertBox("error", "Storage full", "Try a smaller photo.");
  }
  render();
}

function card(c) {
  return `<div class="card">
    <div class="contact-body">
      <div class="row">${avatar(c)}<div><h3>${safe(c.fullName)}</h3><small>${safe(c.phone)}</small></div></div>
      ${c.email ? `<p><i class="fa-solid fa-envelope"></i>${safe(c.email)}</p>` : ""}
      ${c.address ? `<p><i class="fa-solid fa-location-dot"></i>${safe(c.address)}</p>` : ""}
      ${c.notes ? `<small>${safe(c.notes)}</small>` : ""}
      <div>${c.group ? `<span class="tag">${safe(c.group)}</span>` : ""}
        ${c.emergency ? '<span class="tag e"><i class="fa-solid fa-heart-pulse"></i> Emergency</span>' : ""}</div>
    </div>
    <div class="contact-foot" data-id="${c.id}">
      <div>
        <a class="tool" href="tel:${safe(c.phone)}" aria-label="Call"><i class="fa-solid fa-phone"></i></a>
        ${c.email ? `<a class="tool" href="mailto:${safe(c.email)}" aria-label="Email"><i class="fa-solid fa-envelope"></i></a>` : ""}
      </div>
      <div>
        <button class="tool ${c.favorite ? "on-fav" : ""}" data-action="favorite" aria-label="Favorite"><i class="fa-solid fa-star"></i></button>
        <button class="tool ${c.emergency ? "on-emg" : ""}" data-action="emergency" aria-label="Emergency"><i class="fa-solid fa-heart-pulse"></i></button>
        <button class="tool" data-action="edit" aria-label="Edit"><i class="fa-solid fa-pen"></i></button>
        <button class="tool" data-action="delete" aria-label="Delete"><i class="fa-solid fa-trash"></i></button>
      </div>
    </div>
  </div>`;
}

const sideList = (list, emptyText) =>
  list.map((c) => `<div class="mini">${avatar(c, "small")}<div><b>${safe(c.fullName)}</b><br><small>${safe(c.phone)}</small></div>
    <a href="tel:${safe(c.phone)}" aria-label="Call"><i class="fa-solid fa-phone"></i></a></div>`).join("") ||
  `<p class="empty">${emptyText}</p>`;

function render() {
  const term = $("search").value.trim().toLowerCase();
  const shown = contacts.filter((c) =>
    [c.fullName, c.phone, c.email].some((v) => v.toLowerCase().includes(term)));
  const favs = contacts.filter((c) => c.favorite);
  const emgs = contacts.filter((c) => c.emergency);

  $("total").textContent = $("count").textContent = contacts.length;
  $("favCount").textContent = favs.length;
  $("emgCount").textContent = emgs.length;
  $("list").innerHTML = shown.map(card).join("") ||
    '<div class="empty"><h3>No contacts found</h3><p>Click "Add Contact" to get started</p></div>';
  $("favList").innerHTML = sideList(favs, "No favorites yet");
  $("emgList").innerHTML = sideList(emgs, "No emergency contacts");
}

$("addBtn").onclick = () => openForm();
$("search").oninput = render;
document.querySelectorAll(".close").forEach((b) => (b.onclick = () => modal.close()));

$("photo").onchange = (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (file.size > 1024 * 1024)
    return alertBox("error", "Large Photo", "Choose a photo under 1 MB.");
  const reader = new FileReader();
  reader.onload = () => { photo = reader.result; showPreview(); };
  reader.readAsDataURL(file);
};

form.onsubmit = (e) => {
  e.preventDefault();
  const contact = {
    id: editId || Date.now(), photo,
    favorite: $("favorite").checked, emergency: $("emergency").checked
  };
  fields.forEach((f) => (contact[f] = $(f).value.trim()));

  const error = validate(contact);
  if (error) {
    const [title, text, field] = error;
    return alertBox("error", title, text).then(() => $(field).focus());
  }

  const isEdit = editId !== null;
  if (isEdit) contacts = contacts.map((c) => (c.id === editId ? contact : c));
  else contacts.push(contact);

  modal.close();
  save();
  alertBox("success", isEdit ? "Updated!" : "Added!",
    `Contact has been ${isEdit ? "updated" : "added"} successfully.`);
};

$("list").onclick = async (e) => {
  const button = e.target.closest("[data-action]");
  if (!button) return;
  const id = Number(button.closest("[data-id]").dataset.id);
  const contact = contacts.find((c) => c.id === id);
  const action = button.dataset.action;

  if (action === "edit") return openForm(contact);
  if (action === "delete") {
    const result = await Swal.fire({
      icon: "warning", title: "Delete Contact?",
      text: `${contact.fullName} will be removed.`, showCancelButton: true,
      confirmButtonText: "Delete", confirmButtonColor: "#e7000b"
    });
    if (!result.isConfirmed) return;
    contacts = contacts.filter((c) => c.id !== id);
  } else {
    contact[action] = !contact[action];
  }
  save();
};

render();





