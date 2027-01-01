pub mod stubs;
use stubs::*;

use std::collections::HashMap;
use std::ffi::{CStr, CString};
use std::os::raw::{c_int, c_void};
use std::ptr;
use std::sync::{Arc, Mutex};
use std::sync::atomic::{AtomicPtr, Ordering, AtomicUsize};
use std::time::Instant;

use base_error::*;
use common::hash::FastHasherBuilder;

use crate::{MessageHandler, RequestHandler, WebViewBuilder, WebViewHandle};

extern "C" fn free_cb(ptr: *mut c_void) {
    unsafe {
        free(ptr);
    }
}

pub(crate) struct LinuxProxyInner {
    pub(crate) web_view: AtomicPtr<c_void>,
    pub(crate) window: AtomicPtr<c_void>,
    pub(crate) main_thread: std::thread::ThreadId,
    pub(crate) requests: Mutex<HashMap<String, Request, FastHasherBuilder>>,
    pub(crate) request_counter: AtomicUsize,
}

struct Request {
    ptr: usize,
    start_time: Instant,
}

impl LinuxProxyInner {
    fn run_open_file_dialog(&self, title: &str) -> Result<Option<String>> {
        unsafe {
            let title_c = CString::new(title)?;
            let window = self.window.load(Ordering::SeqCst);
            let dialog = gtk_file_chooser_native_new(
                title_c.as_ptr(),
                window,
                0, // GTK_FILE_CHOOSER_ACTION_OPEN
                ptr::null(),
                ptr::null(),
            );
            if dialog.is_null() {
                return Err(err_msg("Failed to create GtkFileChooserNative dialog"));
            }
            let res = gtk_native_dialog_run(dialog);
            let result = if res == -3 { // GTK_RESPONSE_ACCEPT
                let ptr = gtk_file_chooser_get_filename(dialog);
                if !ptr.is_null() {
                    let s = CStr::from_ptr(ptr).to_string_lossy().to_string();
                    g_free(ptr as *mut _);
                    Ok(Some(s))
                } else {
                    Ok(None)
                }
            } else {
                Ok(None)
            };
            gtk_native_dialog_destroy(dialog);
            result
        }
    }

    fn run_save_file_dialog(&self, title: &str, default_name: Option<&str>) -> Result<Option<String>> {
        unsafe {
            let title_c = CString::new(title)?;
            let window = self.window.load(Ordering::SeqCst);
            let dialog = gtk_file_chooser_native_new(
                title_c.as_ptr(),
                window,
                1, // GTK_FILE_CHOOSER_ACTION_SAVE
                ptr::null(),
                ptr::null(),
            );
            if dialog.is_null() {
                return Err(err_msg("Failed to create GtkFileChooserNative dialog"));
            }
            if let Some(name) = default_name {
                if let Ok(name_c) = CString::new(name) {
                    gtk_file_chooser_set_current_name(dialog, name_c.as_ptr());
                }
            }
            let res = gtk_native_dialog_run(dialog);
            let result = if res == -3 { // GTK_RESPONSE_ACCEPT
                let ptr = gtk_file_chooser_get_filename(dialog);
                if !ptr.is_null() {
                    let s = CStr::from_ptr(ptr).to_string_lossy().to_string();
                    g_free(ptr as *mut _);
                    Ok(Some(s))
                } else {
                    Ok(None)
                }
            } else {
                Ok(None)
            };
            gtk_native_dialog_destroy(dialog);
            result
        }
    }

    fn run_start_drag(&self) {
        let window = self.window.load(Ordering::SeqCst);
        if window.is_null() {
            return;
        }
        unsafe {
            let display = gtk_widget_get_display(window);
            if display.is_null() {
                return;
            }
            let seat = gdk_display_get_default_seat(display);
            if seat.is_null() {
                return;
            }
            let pointer = gdk_seat_get_pointer(seat);
            if pointer.is_null() {
                return;
            }
            let mut root_x: c_int = 0;
            let mut root_y: c_int = 0;
            gdk_device_get_position(pointer, ptr::null_mut(), &mut root_x, &mut root_y);
            let timestamp = gtk_get_current_event_time();
            gtk_window_begin_move_drag(window, 1, root_x, root_y, timestamp);
        }
    }

    fn run_minimize(&self) {
        let window = self.window.load(Ordering::SeqCst);
        if !window.is_null() {
            unsafe {
                gtk_window_iconify(window);
            }
        }
    }

    fn run_toggle_maximize(&self) {
        let window = self.window.load(Ordering::SeqCst);
        if !window.is_null() {
            unsafe {
                if gtk_window_is_maximized(window) != 0 {
                    gtk_window_unmaximize(window);
                } else {
                    gtk_window_maximize(window);
                }
            }
        }
    }

    fn run_close(&self) {
        let window = self.window.load(Ordering::SeqCst);
        if !window.is_null() {
            unsafe {
                gtk_window_close(window);
            }
        }
    }
}

#[derive(Clone)]
pub struct WebViewProxy {
    pub(crate) inner: Arc<LinuxProxyInner>,
}

struct CookieState {
    remaining: usize,
    web_view: *mut c_void,
    html: Option<String>,
    url: Option<String>,
}

unsafe fn load_content(web_view: *mut c_void, html: Option<&String>, url: Option<&String>) -> Result<()> {
    if let Some(h) = html {
        let content_cstr = CString::new(h.as_str())
            .map_err(|e| format_err!("Invalid HTML content string: {}", e))?;
        let base_uri = url.map(|s| s.as_str()).unwrap_or(crate::CUSTOM_SCHEME_URL);
        let base_uri_cstr = CString::new(base_uri)
            .map_err(|e| format_err!("Invalid URL string: {}", e))?;
        webkit_web_view_load_html(web_view, content_cstr.as_ptr(), base_uri_cstr.as_ptr());
    } else if let Some(u) = url {
        let uri_cstr = CString::new(u.as_str())
            .map_err(|e| format_err!("Invalid URL string: {}", e))?;
        webkit_web_view_load_uri(web_view, uri_cstr.as_ptr());
    }
    Ok(())
}

extern "C" fn on_cookie_added(_manager: *mut c_void, _res: *mut c_void, user_data: *mut c_void) {
    unsafe {
        let state = &mut *(user_data as *mut CookieState);
        state.remaining -= 1;
        if state.remaining == 0 {
            let _ = load_content(state.web_view, state.html.as_ref(), state.url.as_ref());
            let _ = Box::from_raw(user_data as *mut CookieState);
        }
    }
}

enum GuiTask {
    EvalJs(String),
    SendResponse {
        request_id: String,
        status_code: u16,
        mime_type: String,
        body: Vec<u8>,
    },
    OpenFileDialog {
        title: String,
        sender: std::sync::mpsc::Sender<Result<Option<String>>>,
    },
    SaveFileDialog {
        title: String,
        default_name: Option<String>,
        sender: std::sync::mpsc::Sender<Result<Option<String>>>,
    },
    StartDrag,
    Minimize,
    ToggleMaximize,
    Close,
}

extern "C" fn idle_task_cb(data: *mut c_void) -> c_int {
    unsafe {
        let box_data = Box::from_raw(data as *mut (Arc<LinuxProxyInner>, GuiTask));
        let (inner, task) = *box_data;
        let web_view = inner.web_view.load(Ordering::SeqCst);

        match task {
            GuiTask::EvalJs(script) => {
                if !web_view.is_null() {
                    if let Ok(c_script) = CString::new(script) {
                        webkit_web_view_run_javascript(
                            web_view,
                            c_script.as_ptr(),
                            ptr::null_mut(),
                            ptr::null_mut(),
                            ptr::null_mut(),
                        );
                    }
                }
            }
            GuiTask::SendResponse { request_id, status_code: _, mime_type, body } => {
                let req_ptr = {
                    let mut requests = inner.requests.lock().unwrap();
                    requests.remove(&request_id)
                };
                if let Some(req_val) = req_ptr {
                    let request = req_val.ptr as *mut c_void;
                    let len = body.len();
                    let stream = g_memory_input_stream_new();
                    if len > 0 {
                        let ptr = malloc(len);
                        memcpy(ptr, body.as_ptr() as *const c_void, len);
                        g_memory_input_stream_add_data(
                            stream,
                            ptr,
                            len as isize,
                            Some(free_cb),
                        );
                    }
                    // Status code is intentionally ignored in legacy WebKit C-API because it lacks a response object
                    let mime_cstr = CString::new(mime_type).unwrap_or_else(|_| CString::new("application/octet-stream").unwrap());
                    webkit_uri_scheme_request_finish(request, stream, len as i64, mime_cstr.as_ptr());

                    // println!("Response sent in {:?}", Instant::now() - req_val.start_time);
                }
            }
            GuiTask::OpenFileDialog { title, sender } => {
                let _ = sender.send(inner.run_open_file_dialog(&title));
            }
            GuiTask::SaveFileDialog { title, default_name, sender } => {
                let _ = sender.send(inner.run_save_file_dialog(&title, default_name.as_deref()));
            }
            GuiTask::StartDrag => {
                inner.run_start_drag();
            }
            GuiTask::Minimize => {
                inner.run_minimize();
            }
            GuiTask::ToggleMaximize => {
                inner.run_toggle_maximize();
            }
            GuiTask::Close => {
                inner.run_close();
            }
        }
        0 // G_SOURCE_REMOVE (execute once)
    }
}

impl WebViewProxy {
    pub fn post_message(&self, message: &str) -> Result<()> {
        self.eval_js(&super::create_post_message_script(message))
    }

    fn post_gui_task(&self, task: GuiTask) -> Result<()> {
        let box_task = Box::new((self.inner.clone(), task));
        unsafe {
            g_idle_add(idle_task_cb, Box::into_raw(box_task) as *mut c_void);
        }
        Ok(())
    }

    pub fn eval_js(&self, script: &str) -> Result<()> {
        self.post_gui_task(GuiTask::EvalJs(script.to_string()))
    }

    pub fn send_binary(&self, _stream_id: &str, _data: &[u8]) -> Result<()> {
        Err(err_msg("Binary push streaming is only supported on Windows. Use send_response instead."))
    }

    pub fn send_response(&self, request_id: &str, status_code: u16, mime_type: &str, body: &[u8]) -> Result<()> {
        let task = GuiTask::SendResponse {
            request_id: request_id.to_string(),
            status_code,
            mime_type: mime_type.to_string(),
            body: body.to_vec(),
        };
        self.post_gui_task(task)
    }

    pub fn open_file_dialog(&self, title: &str) -> Result<Option<String>> {
        if std::thread::current().id() == self.inner.main_thread {
            self.inner.run_open_file_dialog(title)
        } else {
            let (tx, rx) = std::sync::mpsc::channel();
            let task = Box::new((
                self.inner.clone(),
                GuiTask::OpenFileDialog {
                    title: title.to_string(),
                    sender: tx,
                },
            ));
            unsafe {
                g_idle_add(idle_task_cb, Box::into_raw(task) as *mut c_void);
            }
            rx.recv()?
        }
    }

    pub fn save_file_dialog(&self, title: &str, default_name: Option<&str>) -> Result<Option<String>> {
        if std::thread::current().id() == self.inner.main_thread {
            self.inner.run_save_file_dialog(title, default_name)
        } else {
            let (tx, rx) = std::sync::mpsc::channel();
            let task = Box::new((
                self.inner.clone(),
                GuiTask::SaveFileDialog {
                    title: title.to_string(),
                    default_name: default_name.map(|s| s.to_string()),
                    sender: tx,
                },
            ));
            unsafe {
                g_idle_add(idle_task_cb, Box::into_raw(task) as *mut c_void);
            }
            rx.recv()?
        }
    }

    pub fn start_drag(&self) -> Result<()> {
        if std::thread::current().id() == self.inner.main_thread {
            self.inner.run_start_drag();
            Ok(())
        } else {
            self.post_gui_task(GuiTask::StartDrag)
        }
    }

    pub fn minimize(&self) -> Result<()> {
        if std::thread::current().id() == self.inner.main_thread {
            self.inner.run_minimize();
            Ok(())
        } else {
            self.post_gui_task(GuiTask::Minimize)
        }
    }

    pub fn toggle_maximize(&self) -> Result<()> {
        if std::thread::current().id() == self.inner.main_thread {
            self.inner.run_toggle_maximize();
            Ok(())
        } else {
            self.post_gui_task(GuiTask::ToggleMaximize)
        }
    }

    pub fn close(&self) -> Result<()> {
        if std::thread::current().id() == self.inner.main_thread {
            self.inner.run_close();
            Ok(())
        } else {
            self.post_gui_task(GuiTask::Close)
        }
    }
}

extern "C" fn destroy_window_cb(_widget: *mut c_void, _data: *mut c_void) {
    unsafe {
        gtk_main_quit();
    }
}

extern "C" fn on_context_menu_cb(
    _web_view: *mut c_void,
    _context_menu: *mut c_void,
    _event: *mut c_void,
    _hit_test_result: *mut c_void,
    _user_data: *mut c_void,
) -> c_int {
    1 // Return TRUE to suppress the default WebKit right-click context menu
}

extern "C" fn on_script_msg(_ucm: *mut c_void, js_result: *mut c_void, user_data: *mut c_void) {
    unsafe {
        if user_data.is_null() {
            return;
        }
        let data = user_data as *mut (WebViewHandle, MessageHandler);
        let (ref handle, ref handler) = *data;

        let val = webkit_javascript_result_get_js_value(js_result);
        let c_str = jsc_value_to_string(val);
        let msg = if !c_str.is_null() {
            let s = CStr::from_ptr(c_str).to_string_lossy().to_string();
            g_free(c_str as *mut _);
            s
        } else {
            String::new()
        };

        handler(handle.clone(), msg);
    }
}

extern "C" fn on_request_cb(request: *mut c_void, user_data: *mut c_void) {
    let start_time = Instant::now();
    unsafe {
        if user_data.is_null() {
            return;
        }
        let data = user_data as *mut (WebViewHandle, RequestHandler);
        let (ref handle, ref handler) = *data;

        let uri_ptr = webkit_uri_scheme_request_get_uri(request);
        let uri_str = if !uri_ptr.is_null() {
            CStr::from_ptr(uri_ptr).to_string_lossy().to_string()
        } else {
            String::new()
        };

        let request_id = handle.proxy.inner.request_counter.fetch_add(1, Ordering::SeqCst).to_string();

        g_object_ref(request);
        let req_val = request as usize;
        {
            let mut requests = handle.proxy.inner.requests.lock().unwrap();
            requests.insert(request_id.clone(), Request { ptr: req_val, start_time });
        }

        handler(handle.clone(), request_id, uri_str);
    }
}

pub fn run(mut builder: WebViewBuilder) -> Result<()> {
    // Dynamically load WebKit2GTK runtime libraries and symbols before making webview
    let _vt = vtable()?;

    let title_cstr = CString::new(builder.title)
        .map_err(|e| format_err!("Invalid window title string: {}", e))?;
    let is_devtools = builder.devtools;
    let auto_open_devtools = builder.devtools_auto_open;

    let inner = Arc::new(LinuxProxyInner {
        web_view: AtomicPtr::new(ptr::null_mut()),
        window: AtomicPtr::new(ptr::null_mut()),
        main_thread: std::thread::current().id(),
        requests: Default::default(),
        request_counter: AtomicUsize::new(0),
    });

    let proxy = WebViewProxy { inner: inner.clone() };
    let handle = WebViewHandle { proxy };

    unsafe {
        gtk_init(ptr::null_mut(), ptr::null_mut());

        let window = gtk_window_new(0);
        if window.is_null() {
            return Err(err_msg("Failed to create GTK window."));
        }

        inner.window.store(window, Ordering::SeqCst);
        
        if let Some(ref icon) = builder.icon {
            let rowstride = (icon.width * 4) as c_int;
            let data_len = icon.rgba.len();
            let data_ptr = malloc(data_len);
            memcpy(data_ptr, icon.rgba.as_ptr() as *const c_void, data_len);
            let pixbuf = gdk_pixbuf_new_from_data(
                data_ptr as *const u8,
                0, // GDK_COLORSPACE_RGB
                1, // has_alpha = true
                8, // bits_per_sample
                icon.width as c_int,
                icon.height as c_int,
                rowstride,
                ptr::null_mut(),
                ptr::null_mut(),
            );
            if !pixbuf.is_null() {
                gtk_window_set_icon(window, pixbuf);
                g_object_unref(pixbuf);
            }
        }
        
        gtk_window_set_title(window, title_cstr.as_ptr());
        gtk_window_set_default_size(window, builder.width as c_int, builder.height as c_int);

        if !builder.titlebar {
            gtk_window_set_decorated(window, 0);
        }

        if builder.prefer_dark_theme {
            let gtk_settings = gtk_settings_get_default();
            if !gtk_settings.is_null() {
                let prop_name = CString::new("gtk-application-prefer-dark-theme").unwrap();
                (get_vtable().g_object_set)(gtk_settings, prop_name.as_ptr(), 1i32, ptr::null_mut::<c_void>());
            }
        }

        if builder.maximized {
            gtk_window_maximize(window);
        }

        let destroy_signal = CString::new("destroy").unwrap();
        g_signal_connect_data(
            window,
            destroy_signal.as_ptr(),
            destroy_window_cb as *mut c_void,
            ptr::null_mut(),
            ptr::null_mut(),
            0,
        );

        let web_view = if let Some(ref data_dir) = builder.user_data_dir {
            let data_dir_c = CString::new(data_dir.as_str()).unwrap();
            let base_data_dir = CString::new("base-data-directory").unwrap();
            let base_cache_dir = CString::new("base-cache-directory").unwrap();
            let manager = (get_vtable().webkit_website_data_manager_new)(
                base_data_dir.as_ptr(), data_dir_c.as_ptr(),
                base_cache_dir.as_ptr(), data_dir_c.as_ptr(),
                ptr::null_mut::<c_void>()
            );
            let context = webkit_web_context_new_with_website_data_manager(manager);
            webkit_web_view_new_with_context(context)
        } else {
            webkit_web_view_new()
        };
        
        if web_view.is_null() {
            return Err(err_msg("Failed to create WebKitWebView instance."));
        }

        let settings = webkit_web_view_get_settings(web_view);
        if !settings.is_null() {
            webkit_settings_set_enable_write_console_messages_to_stdout(settings, 1);
            webkit_settings_set_disable_web_security(settings, 1);
            webkit_settings_set_allow_file_access_from_file_urls(settings, 1);
            webkit_settings_set_allow_universal_access_from_file_urls(settings, 1);
            webkit_settings_set_enable_webgl(settings, 1);
            webkit_settings_set_hardware_acceleration_policy(settings, 1); // 1 = WEBKIT_HARDWARE_ACCELERATION_POLICY_ALWAYS
            if is_devtools {
                webkit_settings_set_enable_developer_extras(settings, 1);
            }
        }

        inner.web_view.store(web_view, Ordering::SeqCst);

        if !builder.enable_context_menu && !is_devtools {
            let sig_name = CString::new("context-menu").unwrap();
            g_signal_connect_data(
                web_view,
                sig_name.as_ptr(),
                on_context_menu_cb as *mut c_void,
                ptr::null_mut(),
                ptr::null_mut(),
                0,
            );
        }

        // Register script message handler if provided
        if let Some(handler) = builder.on_message.take() {
            let ucm = webkit_web_view_get_user_content_manager(web_view);
            let ipc_name = CString::new("ipc").unwrap();
            webkit_user_content_manager_register_script_message_handler(ucm, ipc_name.as_ptr());

            let sig_name = CString::new("script-message-received::ipc").unwrap();
            let cb_data = Box::into_raw(Box::new((handle.clone(), handler))) as *mut c_void;
            g_signal_connect_data(
                ucm,
                sig_name.as_ptr(),
                on_script_msg as *mut c_void,
                cb_data,
                ptr::null_mut(),
                0,
            );
        }

        // Register webview URI scheme if provided
        if let Some(handler) = builder.on_request.take() {
            let scheme_cstr = CString::new(crate::CUSTOM_SCHEME).unwrap();
            let context = webkit_web_view_get_context(web_view);
            let sm = webkit_web_context_get_security_manager(context);
            if !sm.is_null() {
                webkit_security_manager_register_uri_scheme_as_secure(sm, scheme_cstr.as_ptr());
                webkit_security_manager_register_uri_scheme_as_cors_enabled(sm, scheme_cstr.as_ptr());
                webkit_security_manager_register_uri_scheme_as_local(sm, scheme_cstr.as_ptr());
            }
            let cb_data = Box::into_raw(Box::new((handle.clone(), handler))) as *mut c_void;
            webkit_web_context_register_uri_scheme(
                context,
                scheme_cstr.as_ptr(),
                on_request_cb,
                cb_data,
                ptr::null_mut(),
            );
        }

        if builder.cookies.is_empty() {
            load_content(web_view, builder.html.as_ref(), builder.url.as_ref())?;
        } else {
            let context = webkit_web_view_get_context(web_view);
            let cookie_manager = webkit_web_context_get_cookie_manager(context);
            
            let state = Box::new(CookieState {
                remaining: builder.cookies.len(),
                web_view,
                html: builder.html,
                url: builder.url,
            });
            let state_ptr = Box::into_raw(state) as *mut c_void;
            
            for cookie in builder.cookies {
                let name_cstr = CString::new(cookie.name).unwrap();
                let value_cstr = CString::new(cookie.value).unwrap();
                let domain_cstr = CString::new(cookie.domain).unwrap();
                let path_cstr = CString::new(cookie.path).unwrap();
                
                let soup_cookie = soup_cookie_new(
                    name_cstr.as_ptr(),
                    value_cstr.as_ptr(),
                    domain_cstr.as_ptr(),
                    path_cstr.as_ptr(),
                    -1
                );
                
                if cookie.http_only {
                    soup_cookie_set_http_only(soup_cookie, 1);
                }
                if cookie.secure {
                    soup_cookie_set_secure(soup_cookie, 1);
                }
                
                webkit_cookie_manager_add_cookie(
                    cookie_manager,
                    soup_cookie,
                    Some(on_cookie_added),
                    state_ptr
                );
            }
        }

        gtk_container_add(window, web_view);
        gtk_widget_show_all(window);
        gtk_window_resize(window, builder.width as c_int, builder.height as c_int);

        if is_devtools && auto_open_devtools {
            webkit_web_inspector_show(webkit_web_view_get_inspector(web_view));
        }

        if let Some(init_cb) = builder.on_init.take() {
            init_cb(handle.clone());
        }

        gtk_main();
    }

    Ok(())
}

pub fn show_error_dialog(title: &str, message: &str) {
    let zenity = std::process::Command::new("zenity")
        .arg("--error")
        .arg("--title")
        .arg(title)
        .arg("--text")
        .arg(message)
        .output();
        
    if let Ok(output) = zenity {
        if output.status.success() {
            return;
        }
    }
    
    let kdialog = std::process::Command::new("kdialog")
        .arg("--error")
        .arg(message)
        .arg("--title")
        .arg(title)
        .output();
        
    if let Ok(output) = kdialog {
        if output.status.success() {
            return;
        }
    }
    
    eprintln!("Error: {}\n{}", title, message);
}
