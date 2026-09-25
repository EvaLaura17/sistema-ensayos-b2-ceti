import { createContext, useState, useEffect } from "react";
import api from "../services/api";

export const LanguageContext = createContext();

export const translations = {
  es: {
    // Header & Brand
    brand_title: "CETI • Ensayos",
    institution_name: "Centro de Enseñanza y Traducción de Idiomas • CETI",
    brand_sub: "Nivel MCER B2",
    docente_active: "Docente Activo",
    student_active: "Estudiante B2",
    role_docente: "DOCENTE",
    role_estudiante: "ESTUDIANTE",
    menu: "Menú",
    language: "Idioma",
    spanish: "Español",
    english: "Inglés",
    powered_by_deepl: "Motor de traducción: DeepL API",

    // Topbar Titles - Docente
    docente_tab_dashboard: "Dashboard General",
    docente_tab_consignas: "Gestión de Consignas y Temas B2",
    docente_tab_estudiantes: "Gestión de Paralelos y Estudiantes",
    docente_tab_entregas: "Entregas de Ensayos por Paralelo",

    // Topbar Titles - Estudiante
    student_tab_dashboard: "Dashboard del Estudiante",
    student_tab_consignas: "Mis Consignas Asignadas",
    student_tab_redaccion: "Espacio de Redacción de Ensayo",
    student_tab_historial: "Historial de Ensayos y Evaluaciones",

    // Sidebar - Docente
    sidebar_dashboard: "Dashboard",
    sidebar_dashboard_desc: "Métricas y vista general",
    sidebar_consignas: "Consignas",
    sidebar_consignas_desc: "Temas de redacción",
    sidebar_estudiantes: "Estudiantes / Grupos",
    sidebar_estudiantes_desc: "Paralelos y alumnos",
    sidebar_entregas: "Entregas de Ensayos",
    sidebar_entregas_desc: "Ensayos por paralelo",

    // Sidebar - Estudiante
    sidebar_my_consignas: "Mis Consignas",
    sidebar_my_consignas_desc: "Temas asignados",
    sidebar_write_essay: "Redactar Ensayo",
    sidebar_write_essay_desc: "Editor de texto con IA",
    sidebar_essay_history: "Historial de Ensayos",
    sidebar_essay_history_desc: "Evaluaciones y feedback",

    // Sidebar Common
    sidebar_active_session: "Sesión activa",
    sidebar_logout: "Cerrar Sesión",

    // KPIs & Dashboard
    kpi_active_consignas: "Consignas Activas",
    kpi_paralelos: "Paralelos / Cursos",
    kpi_total_students: "Total Estudiantes",
    kpi_essays_delivered: "Ensayos Entregados",
    kpi_total_submissions: "Total Entregas",
    kpi_pre_test: "Pre-Test",
    kpi_post_test: "Post-Test",
    kpi_practice: "Práctica",
    kpi_registered_students: "Estudiantes Registrados",
    kpi_active_paralelos: "Paralelos Activos",

    // Banner & Buttons
    dashboard_banner_title: "Administración de Cursos, Consignas y Entregas B2",
    dashboard_banner_desc: "Crea consignas de redacción, administra los estudiantes registrados en tus paralelos y supervisa los ensayos entregados.",
    btn_new_consigna: "Nueva Consigna",
    btn_view_submissions: "Ver Entregas",

    // Entregas Header & Filters
    entregas_header_title: "Entregas de Ensayos por Paralelo",
    entregas_header_desc: "Supervisa, filtra y revisa las redacciones enviadas por los estudiantes de tus paralelos en tiempo real.",
    btn_refresh_submissions: "🔄 Actualizar Entregas",
    filter_by_paralelo: "Filtrar por Paralelo",
    filter_all_paralelos: "Todos los Paralelos",
    filter_by_consigna: "Filtrar por Consigna",
    filter_all_consignas: "Todas las Consignas",
    filter_test_type: "Tipo de Prueba",
    filter_all_types: "Todos los Tipos",
    search_label: "Buscar",
    search_placeholder: "Nombre, CI o contenido...",

    // Table Headers & Rows
    table_submissions_title: "Listado de Redacciones Recibidas",
    table_student: "Estudiante",
    table_paralelo: "Paralelo",
    table_topic: "Consigna / Tema",
    table_test_type: "Tipo de Test",
    table_words: "Palabras",
    table_date: "Fecha de Entrega",
    table_evaluation: "Evaluación",
    table_actions: "Acciones",
    btn_view_essay: "Ver Ensayo",
    pending: "Pendiente",
    words_label: "palabras",
    direct_text: "✍️ Texto Directo",
    pdf_doc: "📄 Archivo PDF",

    // Modal
    modal_submitted_essay: "Ensayo Entregado",
    modal_assigned_consigna: "Consigna Asignada",
    modal_essay_text: "Texto del Ensayo",
    modal_ai_results: "Resultados de Evaluación Automática (Figura 1.2)",
    modal_grammar_errors: "Err. Gramaticales",
    modal_lexical_errors: "Err. Léxicos",
    modal_coherence: "Coherencia (1-9)",
    modal_cohesion: "Cohesión (1-9)",
    modal_error_index: "Índice de Error Ponderado:",
    modal_feedback: "Retroalimentación:",
    copy_text: "Copiar Texto",
    copied: "¡Copiado!",
    close: "Cerrar",

    // Student & Auth
    change_password: "Cambiar Contraseña",
    panel_docente: "PANEL DOCENTE",
    panel_estudiante: "PANEL ESTUDIANTE",
    kpi_submitted_essays: "Ensayos Entregados",
    kpi_target_level: "Nivel Objetivo",
    student_welcome: "¡Bienvenido",
    student_welcome_desc: "Accede a las consignas asignadas por tu docente, redacta tus ensayos argumentativos en inglés y obtén retroalimentación pedagógica formativa.",
    btn_view_my_consignas: "Ver Mis Consignas",
    assigned_topics_title: "Temas de Redacción Asignados",
    assigned_topics_desc: "Selecciona un tema para comenzar tu redacción",
    available_badge: "Disponibles",
    loading_consignas: "Cargando consignas...",
    no_consignas_title: "No tienes consignas asignadas actualmente.",
    no_consignas_desc: "Tu docente publicará nuevos temas próximamente.",
    level_badge: "Nivel",
    words_range: "palabras",
    btn_write: "Redactar",
    my_b2_course: "Mi Curso B2",
    
    // Rubric criteria
    rubric_title: "Criterios de Evaluación MCER B2",
    rubric_desc: "Aspectos que el sistema evaluará en tu redacción",
    criterion_1_title: "1. Precisión Gramatical",
    criterion_1_desc: "Uso correcto de tiempos verbales complejos (conditionals, passive voice, modal verbs) y concordancia sintáctica.",
    criterion_2_title: "2. Riqueza y Variedad Léxica",
    criterion_2_desc: "Vocabulario académico apropiado para nivel B2, sin repetición excesiva de términos básicos.",
    criterion_3_title: "3. Cohesión y Coherencia",
    criterion_3_desc: "Organización clara en párrafos con conectores lógicos (Furthermore, However, Consequently, In conclusion).",
    criterion_4_title: "4. Cumplimiento de la Tarea",
    criterion_4_desc: "Desarrollo completo de los argumentos solicitados dentro del límite de palabras especificado.",

    // Tab 2: Mis Consignas
    catalogue_consignas_title: "Catálogo de Consignas Asignadas",
    catalogue_consignas_desc: "Revisa los enunciados y selecciona la tarea que deseas redactar.",
    btn_start_writing: "Comenzar a Redactar",

    // Tab 3: Redacción
    task_instructions_title: "Instrucciones de la Tarea",
    course_label: "Curso:",
    limit_label: "Límite:",
    words_to: "a",
    select_consigna_msg: "Seleccione una consigna para redactar.",
    writing_area_title: "Área de Redacción",
    writing_area_desc: "Escribe tu ensayo en inglés. Respeta la estructura de introducción, desarrollo y conclusión.",
    words_counter_label: "Palabras:",
    valid_length_msg: "✅ Longitud adecuada para entrega",
    invalid_length_msg: "⚠️ Debe contener entre",
    words_required: "palabras",
    btn_submit_eval: "Enviar para Evaluación",
    submitting_essay: "Enviando ensayo...",
    essay_submitted_success: "¡Ensayo enviado con éxito!",
    essay_submitted_success_desc: "Tu redacción ha sido registrada correctamente en el sistema y guardada para su evaluación.",
    words_missing_for_min: "Faltan {count} palabras para alcanzar el mínimo requerido ({min} palabras)",
    words_over_max_warning: "⚠️ Has superado el límite sugerido ({num} de {max} palabras). Se permite el envío, pero se recomienda sintetizar.",
    words_optimal_msg: "✅ Longitud óptima de redacción ({num} palabras)",
    btn_view_in_history: "Ver en mi Historial",
    btn_write_another: "Redactar otro ensayo",
    submitted_topic_label: "Consigna:",
    submitted_words_count: "Total de palabras:",
    submitted_date_label: "Fecha de entrega:",
    submitted_type_label: "Tipo de entrega:",
    direct_text_badge: "Texto Directo",
    pdf_badge: "Documento PDF",
    test_practice_badge: "Práctica",
    essay_submission_failed: "Error al enviar el ensayo. Por favor revisa tu conexión e inténtalo nuevamente.",

    // Tab 4: Historial
    history_title: "Historial de Ensayos y Calificaciones",
    history_desc: "Registro de ensayos enviados y retroalimentaciones pedagógicas recibidas.",
    no_history_title: "Aún no tienes ensayos enviados.",
    no_history_desc: "Selecciona una consigna activa y redacta tu primer ensayo para recibir evaluación formativa.",
    history_total_essays: "Ensayos registrados:",
    history_view_detail: "Ver Detalle",
    history_status_delivered: "Entregado",
    history_status_evaluated: "Evaluado",
    history_modal_title: "Detalle del Ensayo Entregado",

    // Modal Contraseña
    pwd_modal_title: "Cambiar Contraseña",
    pwd_modal_desc: "Actualiza tu clave de acceso personal",
    pwd_current_label: "Contraseña Actual o Temporal",
    pwd_current_placeholder: "Tu clave actual (ej. temporal recibida)",
    pwd_new_label: "Nueva Contraseña * (mín. 6 caracteres)",
    pwd_new_placeholder: "Nueva contraseña deseada",
    pwd_confirm_label: "Confirmar Nueva Contraseña *",
    pwd_confirm_placeholder: "Repite la nueva contraseña",
    pwd_btn_save: "Actualizar Contraseña",
    pwd_btn_saving: "Guardando...",
    pwd_btn_cancel: "Cancelar",

    // Administrador
    role_admin: "ADMINISTRADOR",
    admin_active: "Administrador Activo",
    panel_admin: "PANEL ADMINISTRATIVO",
    admin_sidebar_dashboard: "Dashboard y Métricas",
    admin_sidebar_dashboard_desc: "Estadísticas globales",
    admin_sidebar_docentes: "Docentes CETI",
    admin_sidebar_docentes_desc: "Creación y administración",
    admin_sidebar_cursos: "Cursos Nivel 6.1 (B2)",
    admin_sidebar_cursos_desc: "Regulares y acelerados",
    admin_sidebar_asignaciones: "Asignación Académica",
    admin_sidebar_asignaciones_desc: "Docentes y sus cursos",
  },
  en: {
    // Header & Brand
    brand_title: "CETI • Essays",
    institution_name: "Language Teaching and Translation Center • CETI",
    brand_sub: "CEFR Level B2",
    docente_active: "Active Teacher",
    student_active: "B2 Student",
    role_docente: "TEACHER",
    role_estudiante: "STUDENT",
    menu: "Menu",
    language: "Language",
    spanish: "Spanish",
    english: "English",
    powered_by_deepl: "Translation engine: DeepL API",

    // Topbar Titles - Docente
    docente_tab_dashboard: "General Dashboard",
    docente_tab_consignas: "B2 Prompts and Topics Management",
    docente_tab_estudiantes: "Paralelos & Students Management",
    docente_tab_entregas: "Student Essay Submissions by Course",

    // Topbar Titles - Estudiante
    student_tab_dashboard: "Student Dashboard",
    student_tab_consignas: "My Assigned Prompts",
    student_tab_redaccion: "Essay Writing Workspace",
    student_tab_historial: "Essay & Evaluation History",

    // Sidebar - Docente
    sidebar_dashboard: "Dashboard",
    sidebar_dashboard_desc: "Metrics and general overview",
    sidebar_consignas: "Prompts",
    sidebar_consignas_desc: "Essay writing topics",
    sidebar_estudiantes: "Students / Groups",
    sidebar_estudiantes_desc: "Courses and enrolled students",
    sidebar_entregas: "Essay Submissions",
    sidebar_entregas_desc: "Essays by paralelo",

    // Sidebar - Estudiante
    sidebar_my_consignas: "My Prompts",
    sidebar_my_consignas_desc: "Assigned topics",
    sidebar_write_essay: "Write Essay",
    sidebar_write_essay_desc: "AI text editor",
    sidebar_essay_history: "Essay History",
    sidebar_essay_history_desc: "Evaluations & feedback",

    // Sidebar Common
    sidebar_active_session: "Active session",
    sidebar_logout: "Log Out",

    // KPIs & Dashboard
    kpi_active_consignas: "Active Prompts",
    kpi_paralelos: "Courses / Paralelos",
    kpi_total_students: "Total Students",
    kpi_essays_delivered: "Submitted Essays",
    kpi_total_submissions: "Total Submissions",
    kpi_pre_test: "Pre-Test",
    kpi_post_test: "Post-Test",
    kpi_practice: "Practice",
    kpi_registered_students: "Registered Students",
    kpi_active_paralelos: "Active Paralelos",

    // Banner & Buttons
    dashboard_banner_title: "B2 Courses, Prompts and Deliverables Administration",
    dashboard_banner_desc: "Create essay prompts, manage enrolled students in your paralelos, and oversee submitted essays in real time.",
    btn_new_consigna: "New Prompt",
    btn_view_submissions: "View Submissions",

    // Entregas Header & Filters
    entregas_header_title: "Essay Submissions by Paralelo",
    entregas_header_desc: "Monitor, filter, and review essays submitted by students in your paralelos in real time.",
    btn_refresh_submissions: "🔄 Refresh Submissions",
    filter_by_paralelo: "Filter by Paralelo",
    filter_all_paralelos: "All Paralelos",
    filter_by_consigna: "Filter by Prompt",
    filter_all_consignas: "All Prompts",
    filter_test_type: "Test Type",
    filter_all_types: "All Types",
    search_label: "Search",
    search_placeholder: "Student name, ID or content...",

    // Table Headers & Rows
    table_submissions_title: "List of Submitted Essays",
    table_student: "Student",
    table_paralelo: "Paralelo",
    table_topic: "Prompt / Topic",
    table_test_type: "Test Type",
    table_words: "Words",
    table_date: "Submission Date",
    table_evaluation: "Evaluation",
    table_actions: "Actions",
    btn_view_essay: "View Essay",
    pending: "Pending",
    words_label: "words",
    direct_text: "✍️ Direct Text",
    pdf_doc: "📄 PDF Document",

    // Modal
    modal_submitted_essay: "Submitted Essay",
    modal_assigned_consigna: "Assigned Prompt",
    modal_essay_text: "Essay Content",
    modal_ai_results: "Automated Evaluation Results (Figure 1.2)",
    modal_grammar_errors: "Grammar Errors",
    modal_lexical_errors: "Lexical Errors",
    modal_coherence: "Coherence (1-9)",
    modal_cohesion: "Cohesion (1-9)",
    modal_error_index: "Weighted Error Index:",
    modal_feedback: "Pedagogical Feedback:",
    copy_text: "Copy Text",
    copied: "Copied!",
    close: "Close",

    // Student & Auth
    change_password: "Change Password",
    panel_docente: "TEACHER PANEL",
    panel_estudiante: "STUDENT PANEL",
    kpi_submitted_essays: "Submitted Essays",
    kpi_target_level: "Target Level",
    student_welcome: "Welcome",
    student_welcome_desc: "Access writing prompts assigned by your instructor, write your argumentative essays in English, and receive formative pedagogical feedback.",
    btn_view_my_consignas: "View My Prompts",
    assigned_topics_title: "Assigned Essay Topics",
    assigned_topics_desc: "Select a topic to start your essay draft",
    available_badge: "Available",
    loading_consignas: "Loading prompts...",
    no_consignas_title: "You currently have no assigned prompts.",
    no_consignas_desc: "Your teacher will publish new writing topics soon.",
    level_badge: "Level",
    words_range: "words",
    btn_write: "Write",
    my_b2_course: "My B2 Course",
    
    // Rubric criteria
    rubric_title: "CEFR B2 Evaluation Criteria",
    rubric_desc: "Aspects the system evaluates in your essay",
    criterion_1_title: "1. Grammatical Accuracy",
    criterion_1_desc: "Accurate use of complex tenses (conditionals, passive voice, modal verbs) and syntactic agreement.",
    criterion_2_title: "2. Lexical Resource & Variety",
    criterion_2_desc: "Academic vocabulary appropriate for CEFR B2, avoiding unnecessary repetition of basic words.",
    criterion_3_title: "3. Cohesion & Coherence",
    criterion_3_desc: "Clear paragraph structure using cohesive devices and linking words (Furthermore, However, Consequently, In conclusion).",
    criterion_4_title: "4. Task Achievement",
    criterion_4_desc: "Comprehensive development of the required prompt points within the specified word limit range.",

    // Tab 2: Mis Consignas
    catalogue_consignas_title: "Assigned Prompts Catalogue",
    catalogue_consignas_desc: "Review the prompt instructions and choose the task you wish to write.",
    btn_start_writing: "Start Writing",

    // Tab 3: Redacción
    task_instructions_title: "Task Instructions",
    course_label: "Course:",
    limit_label: "Word Limit:",
    words_to: "to",
    select_consigna_msg: "Please select a prompt to begin writing.",
    writing_area_title: "Writing Workspace",
    writing_area_desc: "Write your essay in English. Make sure to structure it with introduction, body paragraphs, and conclusion.",
    words_counter_label: "Words:",
    valid_length_msg: "✅ Appropriate length for submission",
    invalid_length_msg: "⚠️ Must contain between",
    words_required: "words",
    btn_submit_eval: "Submit for Evaluation",
    submitting_essay: "Submitting essay...",
    essay_submitted_success: "Essay submitted successfully!",
    essay_submitted_success_desc: "Your essay has been successfully recorded in the system and queued for pedagogical assessment.",
    words_missing_for_min: "Need {count} more words to reach minimum ({min} required)",
    words_over_max_warning: "⚠️ You have exceeded the suggested limit ({num} of {max} words). Submission is allowed, but conciseness is suggested.",
    words_optimal_msg: "✅ Optimal essay length ({num} words)",
    btn_view_in_history: "View in My History",
    btn_write_another: "Write another essay",
    submitted_topic_label: "Prompt:",
    submitted_words_count: "Total words:",
    submitted_date_label: "Submission date:",
    submitted_type_label: "Submission type:",
    direct_text_badge: "Direct Text",
    pdf_badge: "PDF Document",
    test_practice_badge: "Practice",
    essay_submission_failed: "Error submitting essay. Please check your connection and try again.",

    // Tab 4: Historial
    history_title: "Essay & Grades History",
    history_desc: "Log of submitted essays and received pedagogical feedback.",
    no_history_title: "You have not submitted any essays yet.",
    no_history_desc: "Select an active prompt and write your first essay to receive instant formative feedback.",
    history_total_essays: "Registered essays:",
    history_view_detail: "View Details",
    history_status_delivered: "Submitted",
    history_status_evaluated: "Evaluated",
    history_modal_title: "Submitted Essay Details",

    // Modal Contraseña
    pwd_modal_title: "Change Password",
    pwd_modal_desc: "Update your personal account credentials",
    pwd_current_label: "Current or Temporary Password",
    pwd_current_placeholder: "Your current password (e.g. temporary code)",
    pwd_new_label: "New Password * (min. 6 characters)",
    pwd_new_placeholder: "Enter new desired password",
    pwd_confirm_label: "Confirm New Password *",
    pwd_confirm_placeholder: "Re-enter new password",
    pwd_btn_save: "Update Password",
    pwd_btn_saving: "Saving...",
    pwd_btn_cancel: "Cancel",

    // Administrador
    role_admin: "ADMINISTRATOR",
    admin_active: "Active Administrator",
    panel_admin: "ADMINISTRATIVE PANEL",
    admin_sidebar_dashboard: "Dashboard & Metrics",
    admin_sidebar_dashboard_desc: "Global statistics",
    admin_sidebar_docentes: "CETI Teachers",
    admin_sidebar_docentes_desc: "Creation & management",
    admin_sidebar_cursos: "Level 6.1 (B2) Courses",
    admin_sidebar_cursos_desc: "Regular & accelerated",
    admin_sidebar_asignaciones: "Academic Assignment",
    admin_sidebar_asignaciones_desc: "Teachers and their courses",
  }
};

const frontendCache = {};

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => {
    return localStorage.getItem("ceti_idioma") || "es";
  });

  useEffect(() => {
    localStorage.setItem("ceti_idioma", lang);
    document.documentElement.lang = lang;
  }, [lang]);

  function toggleLanguage() {
    setLang((prev) => (prev === "es" ? "en" : "es"));
  }

  function t(key) {
    return translations[lang]?.[key] || translations["es"]?.[key] || key;
  }

  /**
   * Traduce cualquier texto dinámico en vivo usando el backend con DeepL API.
   * Cuenta con almacenamiento en memoria para respuesta instantánea.
   */
  async function traducirConDeepL(texto, targetLang = null) {
    if (!texto || !texto.trim()) return texto;
    const target = (targetLang || (lang === "es" ? "EN" : "ES")).toUpperCase();
    const cacheKey = `${texto.trim()}::${target}`;
    
    if (frontendCache[cacheKey]) {
      return frontendCache[cacheKey];
    }

    try {
      const res = await api.post("traduccion/", {
        texto: texto.trim(),
        target_lang: target
      });
      const traducido = res.data?.texto_traducido || texto;
      frontendCache[cacheKey] = traducido;
      return traducido;
    } catch (err) {
      console.warn("Fallo en servicio de traducción DeepL:", err);
      return texto;
    }
  }

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLanguage, t, traducirConDeepL }}>
      {children}
    </LanguageContext.Provider>
  );
}
