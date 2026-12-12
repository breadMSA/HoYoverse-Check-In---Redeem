// Logs the gift site back in with the HoYoverse account saved in the popup.
// Runs only while the background script has asked for a login (autoLoginUntil).
(async () => {
	const api = typeof browser !== 'undefined' ? browser : chrome;
	const get = keys => new Promise(r => api.storage.local.get(keys, r));
	const { autoLoginUntil, hoyolab_username, hoyolab_password } =
		await get(['autoLoginUntil', 'hoyolab_username', 'hoyolab_password']);
	if (!autoLoginUntil || Date.now() > autoLoginUntil) return;
	if (!hoyolab_username || !hoyolab_password) return;

	const waitFor = (fn, ms = 20000) => new Promise(resolve => {
		const end = Date.now() + ms;
		(function tick() {
			const v = fn();
			if (v) return resolve(v);
			if (Date.now() > end) return resolve(null);
			setTimeout(tick, 300);
		})();
	});

	const setValue = (input, value) => {
		const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
		setter.call(input, value);
		input.dispatchEvent(new Event('input', { bubbles: true }));
		input.dispatchEvent(new Event('change', { bubbles: true }));
	};

	if (location.hostname === 'account.hoyoverse.com') {
		// The login form inside the gift site's login dialog
		const user = await waitFor(() => document.querySelector('input[name="username"]'));
		const pass = await waitFor(() => document.querySelector('input[name="password"]'));
		if (!user || !pass) return;
		setValue(user, hoyolab_username);
		setValue(pass, hoyolab_password);
		const btn = await waitFor(() => {
			const b = document.querySelector('button[type="submit"]');
			return b && !b.classList.contains('is-disabled') && !b.disabled ? b : null;
		}, 5000);
		if (btn) btn.click();
		// A slider captcha can appear after submitting; ask to bring this tab forward
		const captcha = await waitFor(() => /拖動滑塊|drag the slider|complete the puzzle/i.test(document.body.innerText), 8000);
		if (captcha) api.runtime.sendMessage({ action: 'autoLoginNeedsCaptcha' });
		return;
	}

	// The gift page itself: open the login dialog if it shows as logged out
	const loginLink = await waitFor(() => document.querySelector('.mihoyo-account-role__login'), 15000);
	if (loginLink) loginLink.click();
})();
