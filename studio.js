"use strict";

const nav = document.getElementById("nav");
const menu = document.querySelector(".menu");
const compactHeader = matchMedia("(max-width: 850px)");
function closeMenu() {
  nav.hidden = compactHeader.matches;
  menu.setAttribute("aria-expanded", "false");
  menu.setAttribute("aria-label", "Open navigation");
}
compactHeader.addEventListener("change", closeMenu);
closeMenu();
menu.addEventListener("click", () => {
  const open = nav.hidden;
  nav.hidden = !open;
  menu.setAttribute("aria-expanded", String(open));
  menu.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
});
nav.addEventListener("click", closeMenu);
document.addEventListener("pointerdown", event => {
  if (!event.target.closest("header")) closeMenu();
});
document.addEventListener("focusin", event => {
  if (!event.target.closest("header")) closeMenu();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && compactHeader.matches && !nav.hidden) { closeMenu(); menu.focus(); }
});
const navLinks = [...nav.querySelectorAll("a")];
const anchors = navLinks.map(a => document.querySelector(a.hash));
let pendingNav;
function markSection() {
  pendingNav = false;
  const mark = document.querySelector("header").offsetHeight + 44;
  const index = anchors.reduce((best, section, i) => {
    return !section.hidden && section.getBoundingClientRect().top <= mark ? i : best;
  }, 0);
  navLinks.forEach((a,i) => {
    if (i === index) a.setAttribute("aria-current","location"); else a.removeAttribute("aria-current");
  });
}
addEventListener("scroll", () => { if(!pendingNav) { pendingNav = true; requestAnimationFrame(markSection); } }, {passive:true});
addEventListener("resize",markSection);
markSection();

const editor = document.getElementById("editor");
const edit = document.getElementById("edit");
const fields = document.getElementById("fields");
const data = document.getElementById("portfolio-data");
const portfolio = JSON.parse(data.textContent);
const categories = [...document.querySelectorAll(".service")];
const copyNodes = [...document.querySelectorAll("[data-edit]")];
const bookings = [...document.querySelectorAll("[data-book]")];
const socials = [...document.querySelectorAll("[data-social]")];
edit.hidden = !(location.protocol === "file:" || new URLSearchParams(location.search).has("edit"));
const savedMedia = new WeakMap();
const layouts = {
  "brand-films": { count:2, label:"brand film", kind:"video" },
  "ai-visuals": { count:24, label:"campaign image", kind:"image" },
  "ai-ugc": { count:2, label:"UGC video", kind:"video" }
};

const hoverOpened = new Set();
const canHover = matchMedia("(any-hover: hover)");
function setCollection(section, open) {
  const button = section.querySelector(".collection-toggle");
  const panel = section.querySelector(".collection-panel");
  button.setAttribute("aria-expanded", String(open));
  panel.inert = !open;
  if (!open) {
    hoverOpened.delete(section);
    panel.querySelectorAll("video").forEach(video => video.pause());
  }
}
function openCollectionAt(hash) {
  const category = categories.find(section => "#" + section.id === hash);
  if (category) {
    hoverOpened.delete(category);
    setCollection(category, true);
  }
}
for (const section of categories) {
  const button = section.querySelector(".collection-toggle");
  let hoverTimer;
  button.addEventListener("pointerenter", event => {
    if (event.pointerType === "touch" || !canHover.matches) return;
    hoverTimer = setTimeout(() => {
      if (button.getAttribute("aria-expanded") === "false") {
        hoverOpened.add(section);
        setCollection(section, true);
      }
    }, 75);
  });
  button.addEventListener("pointerleave", () => clearTimeout(hoverTimer));
  button.addEventListener("click", () => {
    clearTimeout(hoverTimer);
    hoverOpened.delete(section);
    setCollection(section, button.getAttribute("aria-expanded") !== "true");
  });
}
// Closing only after leaving the gallery group keeps rows under the pointer
// stable as the visitor moves between adjoining sections.
const services = document.querySelector(".services");
let leaveTimer;
services.addEventListener("pointermove", event => {
  if (event.pointerType === "touch" || !canHover.matches) return;
  const bounds = services.getBoundingClientRect();
  services.style.setProperty("--light-x", (event.clientX - bounds.left) + "px");
  services.style.setProperty("--light-y", (event.clientY - bounds.top) + "px");
});
services.addEventListener("pointerenter", () => clearTimeout(leaveTimer));
services.addEventListener("pointerleave", event => {
  if (event.pointerType === "touch") return;
  leaveTimer = setTimeout(() => {
    for (const section of hoverOpened) {
      const playing = [...section.querySelectorAll("video")].some(video => !video.paused);
      if (!playing && !section.contains(document.activeElement)) setCollection(section, false);
    }
  }, 200);
});
document.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener("click", () => openCollectionAt(link.hash));
});
addEventListener("hashchange", () => openCollectionAt(location.hash));
openCollectionAt(location.hash);

function el(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}
const viewer = document.getElementById("image-viewer");
const largeImage = viewer.querySelector("img");
viewer.addEventListener("click", event => {
  if (event.target === viewer) viewer.close();
});
viewer.addEventListener("close", () => largeImage.removeAttribute("src"));

const work = document.querySelector("#work");
const grid = document.querySelector("#work-grid");
const feature = work.querySelector(".featured");
const switcher = work.querySelector(".index-switch");
const browse = document.querySelector("#browse-visuals");
const seriesImages = work.querySelector(".series-images");
const seriesLabels = [...work.querySelectorAll("[data-slots]")];
let series = [], seriesIndex = 0, slides = [], currentSlide = 0;

function showSlide(index) {
  currentSlide = (index + slides.length) % slides.length;
  const item = slides[currentSlide];
  largeImage.alt = item.description || item.title;
  largeImage.src = item.url;
  viewer.querySelector(".image-controls span").textContent = item.title;
  viewer.querySelectorAll(".step").forEach(button => button.hidden = slides.length < 2);
}
function stepControls(parent, move, surface) {
  parent.querySelectorAll(".step").forEach(button => {
    button.addEventListener("click", () => move(button.classList.contains("back") ? -1 : 1));
  });
  parent.addEventListener("keydown", event => {
    if(event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    move(event.key === "ArrowLeft" ? -1 : 1);
  });
  let origin;
  surface.addEventListener("touchstart", event => {
    origin = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive:true});
  surface.addEventListener("touchend", event => {
    if (!origin) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - origin.clientX;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(touch.clientY - origin.clientY)*1.5) {
      if (event.cancelable) event.preventDefault();
      move(dx > 0 ? -1 : 1);
    }
    origin = null;
  }, {passive:false});
}
stepControls(viewer, delta => showSlide(currentSlide + delta), largeImage);
stepControls(feature, delta => showSeries(seriesIndex + delta), seriesImages);

function projectFigure(item, group, featured = false) {
  const figure = el("figure");
  const label = item.description || item.title;
  if (item.kind === "video") {
    const video = el("video");
    video.controls = true;
    video.playsInline = true;
    video.preload = "metadata";
    video.setAttribute("aria-label", label);
    video.src = item.url;
    figure.append(video);
  } else {
    const image = el("img");
    image.alt = label;
    image.loading = featured ? "eager" : "lazy";
    image.decoding = "async";
    image.src = featured ? item.url : item.thumbnail || item.url;
    const expand = action("", () => {
      slides = group.filter(project => project.kind === "image");
      showSlide(slides.indexOf(item));
      viewer.showModal();
    });
    expand.setAttribute("aria-label", "Enlarge " + item.title);
    expand.className = "enlarge";
    expand.append(image);
    figure.append(expand);
  }
  figure.append(el("figcaption", item.title));
  return figure;
}

function emptySlot(category, slot) {
  const label = "Add " + layouts[category].label + " " + (slot + 1);
  const frame = action("+", () => openEditor(category, slot));
  frame.className = "media-slot";
  frame.setAttribute("aria-label", label);
  frame.title = label;
  if (layouts[category].kind === "video") frame.append(el("span", label));
  return frame;
}

function showSeries(index) {
  seriesIndex = (index + series.length) % series.length;
  const {label, images} = series[seriesIndex];
  seriesLabels.forEach(node => node.hidden = node !== label);
  seriesImages.replaceChildren(...images.map(item => projectFigure(item, images, true)));
  const controls = work.querySelector(".series-controls");
  controls.hidden = series.length < 2;
  controls.querySelector(".series-position").textContent = (seriesIndex + 1) + " / " + series.length;
}
function showIndex(open) {
  const expanded = open || !series.length;
  feature.hidden = expanded;
  grid.hidden = !expanded;
  if (!expanded) grid.querySelectorAll("video").forEach(video => video.pause());
  switcher.hidden = !series.length;
  switcher.setAttribute("aria-expanded", String(expanded));
  switcher.querySelector("span").textContent = expanded ? "Featured" : "View all " + portfolio["ai-visuals"].length;
}
switcher.addEventListener("click", () => showIndex(grid.hidden));
browse.addEventListener("click", () => showIndex(true));

function renderGallery() {
  for (const section of categories) {
    const visuals = section.id === "ai-visuals";
    const link = section.querySelector(".browse-work");
    const group = document.querySelector(link.hash);
    const gallery = visuals ? grid : group.querySelector(".gallery");
    const projects = portfolio[section.id];
    group.hidden = link.hidden = edit.hidden && !projects.length;
    link.parentElement.classList.toggle("copy-only", link.hidden);
    const slots = Array(layouts[section.id].count).fill(null);
    projects.forEach((item, index) => { slots[item.slot ?? index] = item; });
    if(visuals) {
      series = seriesLabels.map(label => ({
        label, images: label.dataset.slots.split(" ").map(i => slots[i])
      })).filter(entry => entry.images.every(item => item?.kind === "image"));
      if (series.length) showSeries(0);
      showIndex(false);
    }
    gallery.replaceChildren();
    for (const [slot, item] of slots.entries()) {
      if (item) gallery.append(projectFigure(item, projects));
      else if (!edit.hidden) gallery.append(emptySlot(section.id, slot));
    }
  }
  const visible = work.querySelectorAll(".work-group:not([hidden])");
  work.hidden = !visible.length;
  work.classList.toggle("visuals-only", visible.length === 1 && visible[0].id === "selected-visuals");
  document.querySelectorAll('a[href="#work"]').forEach(link => link.hidden = work.hidden);
  markSection();
}
function field(group, title, value, name, multiline = false) {
  const label = el("label",title);
  const control = el(multiline ? "textarea" : "input");
  control.name = name; control.value = value; control.required = true;
  label.append(control); group.append(label);
  return control;
}
function groupFor(title) {
  const group = el("fieldset");
  group.append(el("legend",title)); fields.append(group);return group;
}
function action(text,onClick) {
  const button=el("button",text);
  button.type="button";button.className="field-button";
  button.addEventListener("click",onClick);return button;
}
function projectFields(group, item, slot) {
  const used = new Set([...group.children].map(row => Number(row.dataset.slot)));
  slot ??= 0;
  while (used.has(slot)) slot++;
  const row=el("div");row.className="project-fields";
  row.dataset.slot = slot;
  field(row,"Project title",item.title,"title");
  const label=el("label","Media type");
  const select=el("select");select.name="kind";
  const kinds = group.dataset.category === "ai-visuals" ? ["image","video"] : ["video"];
  for (const kind of kinds) {const option=el("option",kind==="image"?"Image":"Video");option.value=kind;select.append(option);}
  select.value=item.kind;label.append(select);row.append(label);
  const embedded = item.url.startsWith("data:");
  savedMedia.set(row, embedded ? item.url : "");
  const url = field(row,"Direct media link or file path",embedded ? "" : item.url,"url");
  url.required = false;
  url.placeholder = embedded ? "A media file is already included" : "https://… or assets/…";
  const pickerLabel = el("label","Or choose a file to include");
  const picker = el("input"); picker.type = "file";
  picker.accept = select.value + "/*";
  pickerLabel.append(picker); row.append(pickerLabel);
  select.addEventListener("change", () => {
    picker.value = ""; picker.accept = select.value + "/*"; savedMedia.delete(row); url.value = "";
  });
  picker.addEventListener("change", () => {
    url.setCustomValidity("");
    if (picker.files.length) {
      url.value = "";
      const title = row.querySelector('[name="title"]');
      if (!title.value) title.value = picker.files[0].name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
    }
  });
  url.addEventListener("input", () => { picker.value = ""; url.setCustomValidity(""); });
  field(row,"Media description",item.description,"description").required = false;
  row.append(action("Remove project",()=>row.remove()));
  group.append(row);
}
function addBrandRow(rows, brand) {
  const row = el("div");
  row.className = "project-fields";
  field(row, "Brand name", brand.name, "brand-name");
  const embedded = brand.logo.startsWith("data:");
  const logo = field(row, "Logo link or file path (optional)", embedded ? "" : brand.logo, "brand-logo");
  logo.required = false;
  if (embedded) savedMedia.set(row, brand.logo);
  const label = el("label", embedded ? "Replace included logo" : "Or choose a logo file");
  const upload = el("input");
  upload.type = "file";
  upload.accept = "image/*";
  upload.addEventListener("change", () => { if (upload.files.length) logo.value = ""; });
  logo.addEventListener("input", () => { upload.value = ""; savedMedia.delete(row); });
  label.append(upload);
  row.append(label, action("Remove brand", () => row.remove()));
  rows.append(row);
}

const track = document.querySelector(".brand-track");
const strip = track.parentElement;
const stillStrip = matchMedia("(prefers-reduced-motion: reduce)");
const previewBrands = [
  {name:"Linear", glyph:"linear"},
  {name:"Framer", glyph:"framer"},
  {name:"Vercel", glyph:"vercel"},
  {name:"Nothing", glyph:"dots"},
  {name:"Supabase", glyph:"supabase"}
];
function fitStrip() {
  const first = track.firstElementChild;
  if (!first) return;
  const width = first.getBoundingClientRect().width;
  const count = stillStrip.matches || !width ? 1 : Math.ceil(strip.clientWidth / width) + 1;
  while (track.children.length > count) track.lastElementChild.remove();
  while (track.children.length < count) {
    const copy = first.cloneNode(true);
    copy.setAttribute("aria-hidden", "true");
    track.append(copy);
  }
  track.style.setProperty("--travel", -width + "px");
  const pixelsPerSecond = 10;
  track.style.setProperty("--duration", width / pixelsPerSecond + "s");
  track.classList.toggle("moving", count > 1);
}
const stripObserver = new ResizeObserver(fitStrip);
function renderStrip() {
  const set = el("ul");
  set.className = "brand-set";
  const hasBrands = Boolean(portfolio.brands?.length);
  document.querySelector(".brand-context").hidden = hasBrands;
  strip.setAttribute("aria-label", hasBrands ? "Brands" : "Brands that inspire us");
  for (const brand of hasBrands ? portfolio.brands : previewBrands) {
    const item = el("li");
    item.className = "brand-item";
    if (brand.logo) {
      const logo = el("img");
      logo.alt = "";
      logo.src = brand.logo;
      item.append(logo);
    } else if (brand.glyph) {
      const glyph = el("span");
      glyph.className = "glyph " + brand.glyph + "-glyph";
      glyph.setAttribute("aria-hidden", "true");
      item.append(glyph);
    }
    const label = el("span", brand.name);
    item.append(label);
    set.append(item);
  }
  stripObserver.disconnect();
  track.replaceChildren(set);
  stripObserver.observe(set);
  stripObserver.observe(strip);
  fitStrip();
}
stillStrip.addEventListener("change", fitStrip);
renderStrip();

function openEditor(categoryId, targetSlot) {
  fields.replaceChildren();
  const parts = new Map();
  copyNodes.forEach((node,index)=>{
    const key=node.closest("#faqs")?"FAQs":node.closest("#work")?"Selected work":node.matches("#about p")?"About":node.closest(".services")?"Services":node.closest("footer")?"Contact":"Home";
    if(!parts.has(key))parts.set(key,groupFor(key));
    field(parts.get(key),node.dataset.edit,node.textContent,"copy"+index,node.tagName==="P");
  });
  const url=field(parts.get("Contact"),"Booking URL",bookings[0].href,"booking");
  url.type="url";url.pattern="https?://.+";
  for (const social of socials) {
    const input = field(parts.get("Contact"), social.dataset.social + " profile URL", social.href, social.dataset.social);
    input.type = "url"; input.pattern = "https?://.+";
  }
  const brandGroup = groupFor("Moving brand strip");
  brandGroup.append(el("p", "Add your first brand to replace the preview names and marks. Each entry can include a name and a logo."));
  const brandRows = el("div");
  brandRows.id = "brand-rows";
  brandGroup.append(brandRows);
  for (const brand of portfolio.brands || []) addBrandRow(brandRows, brand);
  brandGroup.append(action("Add brand", () => addBrandRow(brandRows, {name:"", logo:""})));
  for(const section of categories) {
    const group=groupFor(section.querySelector(".collection-toggle span:nth-child(2)").textContent+" portfolio");
    const rows=el("div");rows.dataset.category=section.id;group.append(rows);
    portfolio[section.id].forEach((item, index) => projectFields(rows, item, item.slot ?? index));
    const add = slot => projectFields(rows, {title:"", url:"", kind:layouts[section.id].kind, description:""}, slot);
    group.append(action("Add project", () => add()));
    if(section.id === categoryId) add(targetSlot);
    if (section.id === "ai-visuals") {
      const batch = el("input");
      batch.type = "file";
      batch.multiple = true;
      batch.accept = "image/*";
      const label = el("label", "Add multiple images");
      label.append(batch);
      group.insertBefore(label, rows);
      batch.addEventListener("change", () => {
        for (const file of batch.files) {
          const vacant = [...rows.children].find(row => !savedMedia.get(row) &&
            !row.querySelector('[name="url"]').value && !row.querySelector('[type=file]').files.length &&
            !row.querySelector('[name="title"]').value && row.querySelector("select").value === "image");
          if (!vacant) add();
          const input = (vacant || rows.lastElementChild).querySelector('[type=file]');
          const transfer = new DataTransfer();
          transfer.items.add(file);
          input.files = transfer.files;
          input.dispatchEvent(new Event("change"));
        }
        batch.value = "";
      });
    }
  }
  editor.showModal();
  if(categoryId) fields.querySelector('[data-category="'+categoryId+'"] .project-fields:last-child input').focus();
}
edit.addEventListener("click",()=>openEditor());

function readFile(file) {
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(new Error("The file could not be read. Select it again or use a direct media link."));
    reader.readAsDataURL(file);
  });
}
document.getElementById("edit-form").addEventListener("submit", async event=>{
  event.preventDefault();
  const form=event.currentTarget;
  const save=form.querySelector('[type="submit"]');
  if(save.disabled) return;
  save.disabled=true; save.textContent="Preparing download…";
  const error = document.getElementById("save-error");
  error.textContent="";
  try {
  const answers=new FormData(form);
  const nextPortfolio={brands:[]};
  for (const row of document.getElementById("brand-rows").children) {
    const file = row.querySelector('[type="file"]').files[0];
    const logo = file ? await readFile(file) : row.querySelector('[name="brand-logo"]').value.trim() || savedMedia.get(row) || "";
    nextPortfolio.brands.push({name:row.querySelector('[name="brand-name"]').value.trim(), logo});
  }
  for(const group of fields.querySelectorAll("[data-category]")) {
    const items=[];
    for(const row of group.children) {
      const input = row.querySelector('[name="url"]');
      const file = row.querySelector('[type="file"]').files[0];
      const url = file ? await readFile(file) : input.value.trim() || savedMedia.get(row);
      if(!url) {
        input.setCustomValidity("Choose a media file or enter a direct link.");
        input.reportValidity(); return;
      }
      const item = {
        url,
        slot: Number(row.dataset.slot),
        kind: row.querySelector("select").value,
        title: row.querySelector('[name="title"]').value.trim(),
        description: row.querySelector('[name="description"]').value.trim()
      };
      const original = portfolio[group.dataset.category].find(project => project.url === url);
      if (original?.thumbnail && item.kind === "image") item.thumbnail = original.thumbnail;
      items.push(item);
    }
    nextPortfolio[group.dataset.category]=items.sort((a,b) => a.slot - b.slot);
  }
  copyNodes.forEach((node,index)=>{node.textContent=answers.get("copy"+index).trim()});
  bookings.forEach(a=>{a.href=answers.get("booking").trim()});
  socials.forEach(a=>{a.href=answers.get(a.dataset.social).trim()});
  Object.assign(portfolio,nextPortfolio);
  data.textContent=JSON.stringify(portfolio).replaceAll("<","\\u003c");
  renderStrip();renderGallery();editor.close();
  const page=document.documentElement.cloneNode(true);
  page.querySelector("#fields").replaceChildren();
  page.querySelectorAll(".gallery").forEach(gallery=>gallery.replaceChildren());
  page.querySelector(".brand-track").replaceChildren();
  page.querySelectorAll(".collection-panel").forEach(panel => { panel.inert = true; });
  page.querySelectorAll(".collection-toggle").forEach(button => button.setAttribute("aria-expanded", "false"));
  const saveCopy = page.querySelector('#edit-form [type="submit"]');
  saveCopy.disabled=false; saveCopy.textContent="Save updated HTML";
  page.querySelector("#edit").hidden=true;
  page.querySelectorAll("details[open]").forEach(d=>d.removeAttribute("open"));
  const url=URL.createObjectURL(new Blob(["<!doctype html>\n",page.outerHTML],{type:"text/html"}));
  const link=el("a");link.href=url;link.download="index.html";document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
  } catch(exception) {
    error.textContent=exception.message || "The draft could not be saved. Try using a hosted media link.";
    if(!editor.open) editor.showModal();
  } finally {
    save.disabled=false; save.textContent="Save updated HTML";
  }
});
renderGallery();
