document.addEventListener('DOMContentLoaded', () => {
    // 1. Theme Toggle
    const themeToggleBtn = document.getElementById('theme-toggle');
    const htmlEl = document.documentElement;
    
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme) {
        htmlEl.setAttribute('data-theme', savedTheme);
    } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        htmlEl.setAttribute('data-theme', 'dark');
    }

    themeToggleBtn.addEventListener('click', () => {
        const currentTheme = htmlEl.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        htmlEl.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
    });

    // 2. URL Copy
    const copyBtn = document.getElementById('copy-btn');
    const urlInput = document.getElementById('mcp-url');

    copyBtn.addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText(urlInput.value);
            const originalText = copyBtn.innerText;
            copyBtn.innerText = '복사 완료!';
            copyBtn.style.background = '#10b981'; // Green
            setTimeout(() => {
                copyBtn.innerText = originalText;
                copyBtn.style.background = '';
            }, 2000);
        } catch (err) {
            urlInput.select();
            document.execCommand('copy');
        }
    });

    // 3. Scroll-Reactive Epic Fluid Gradient (Parallax)
    const auroras = document.querySelectorAll('.aurora');
    // Base positions and speeds for parallax
    const auroraConfig = [
        { el: auroras[0], speedX: 0.1, speedY: -0.2, rotateSpeed: 0.02 },
        { el: auroras[1], speedX: -0.15, speedY: -0.1, rotateSpeed: -0.015 },
        { el: auroras[2], speedX: 0.05, speedY: -0.3, rotateSpeed: 0.03 },
        { el: auroras[3], speedX: -0.05, speedY: 0.2, rotateSpeed: -0.02 },
    ];
    
    // Time variable for continuous flow even without scroll
    let time = 0;
    
    const renderFluid = () => {
        const scrollY = window.scrollY;
        time += 0.01; // Continuous ambient time
        
        auroraConfig.forEach((conf) => {
            if(!conf.el) return;
            
            // Calculate scroll parallax
            const moveX = scrollY * conf.speedX;
            const moveY = scrollY * conf.speedY;
            const rot = scrollY * conf.rotateSpeed;
            
            // Calculate ambient floating based on time
            const ambientX = Math.sin(time + conf.speedX * 100) * 100;
            const ambientY = Math.cos(time + conf.speedY * 100) * 100;
            const ambientRot = time * 10;
            
            // Apply Transform
            conf.el.style.transform = `translate(${moveX + ambientX}px, ${moveY + ambientY}px) rotate(${rot + ambientRot}deg) scale(1.2)`;
        });
        
        requestAnimationFrame(renderFluid);
    }
    requestAnimationFrame(renderFluid);


    // 4. Magnetic Liquid Glass Cursor (Desktop only)
    const cursorDot = document.querySelector('[data-cursor-dot]');
    const cursorOutline = document.querySelector('[data-cursor-outline]');
    const magneticElements = document.querySelectorAll('.magnetic-btn, .magnetic-hover');

    // Default cursor positions
    let mouseX = 0, mouseY = 0;
    let outlineX = 0, outlineY = 0;

    // Is hovering a magnetic element
    let isHovering = false;
    let hoveredElement = null;

    if (window.matchMedia("(pointer: fine)").matches) {
        window.addEventListener('mousemove', (e) => {
            mouseX = e.clientX;
            mouseY = e.clientY;
            
            // Move dot immediately
            cursorDot.style.left = `${mouseX}px`;
            cursorDot.style.top = `${mouseY}px`;
        });

        const renderCursor = () => {
            if (!isHovering) {
                // Normal trailing behavior
                outlineX += (mouseX - outlineX) * 0.15;
                outlineY += (mouseY - outlineY) * 0.15;
                cursorOutline.style.left = `${outlineX}px`;
                cursorOutline.style.top = `${outlineY}px`;
                cursorOutline.style.transform = `translate(-50%, -50%) scale(1)`;
                cursorOutline.style.borderRadius = `50%`;
            } else if (hoveredElement) {
                // Magnetic snap behavior
                const rect = hoveredElement.getBoundingClientRect();
                const centerX = rect.left + rect.width / 2;
                const centerY = rect.top + rect.height / 2;
                
                // Pull element slightly towards mouse (parallax)
                const pullX = (mouseX - centerX) * 0.1;
                const pullY = (mouseY - centerY) * 0.1;
                hoveredElement.style.transform = `translate(${pullX}px, ${pullY}px)`;
                
                // Snap outline to the element box
                outlineX += (centerX - outlineX) * 0.2;
                outlineY += (centerY - outlineY) * 0.2;
                cursorOutline.style.left = `${outlineX}px`;
                cursorOutline.style.top = `${outlineY}px`;
                
                // Morph outline to match element
                cursorOutline.style.width = `${rect.width + 10}px`;
                cursorOutline.style.height = `${rect.height + 10}px`;
                cursorOutline.style.borderRadius = getComputedStyle(hoveredElement).borderRadius || '16px';
                cursorOutline.style.background = 'rgba(255, 255, 255, 0.05)';
            }
            
            requestAnimationFrame(renderCursor);
        };
        requestAnimationFrame(renderCursor);

        // Add listeners to magnetic elements
        magneticElements.forEach(el => {
            el.addEventListener('mouseenter', () => {
                isHovering = true;
                hoveredElement = el;
                cursorDot.style.opacity = '0'; // Hide dot to merge with outline
                // Remove blur when covering text so it doesn't make text unreadable
                cursorOutline.style.backdropFilter = 'none';
                cursorOutline.style.webkitBackdropFilter = 'none';
                cursorOutline.style.background = 'rgba(150, 150, 150, 0.15)'; // slightly darker for visibility without blur
            });
            el.addEventListener('mouseleave', () => {
                isHovering = false;
                hoveredElement.style.transform = 'translate(0px, 0px)'; // Reset element
                hoveredElement = null;
                cursorDot.style.opacity = '1'; // Show dot
                // Reset outline styles
                cursorOutline.style.width = '40px';
                cursorOutline.style.height = '40px';
                cursorOutline.style.borderRadius = '50%';
                cursorOutline.style.background = 'rgba(150, 150, 150, 0.1)';
                cursorOutline.style.backdropFilter = 'blur(4px)';
                cursorOutline.style.webkitBackdropFilter = 'blur(4px)';
            });
        });
    }

    // 5. Device Orientation Glare for Mobile Cards (Apple iOS support & Linear Sheen)
    let hasTilt = false;

    const handleOrientation = (event) => {
        const x = event.gamma; // -90 to 90
        const y = event.beta;  // -180 to 180

        if (x !== null && y !== null) {
            if (!hasTilt) {
                hasTilt = true;
                document.documentElement.setAttribute('data-tilt', 'true');
            }

            // Calculate tilt intensity and map to viewport coordinates
            let normX = Math.max(-45, Math.min(45, x));
            let normY = Math.max(0, Math.min(90, y));

            // Map normX (-45 to 45) to position (0vw to 100vw)
            // If phone is tilted left, light source should move right?
            // Actually if you tilt right (positive gamma), light usually moves left. Let's make it intuitive.
            // Let's stick to direct mapping: left tilt -> light left.
            let posX = ((normX + 45) / 90) * 100;
            
            // Map normY (0 to 90) to position (0vh to 100vh)
            let posY = (normY / 90) * 100; 

            document.documentElement.style.setProperty('--glare-x', `${posX}vw`);
            document.documentElement.style.setProperty('--glare-y', `${posY}vh`);
        }
    };

    const initTilt = async () => {
        if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
            try {
                const permission = await DeviceOrientationEvent.requestPermission();
                if (permission === 'granted') {
                    window.addEventListener("deviceorientation", handleOrientation);
                }
            } catch (e) { console.error("Tilt permission error:", e); }
        } else {
            // Android or non-iOS 13+ devices
            window.addEventListener("deviceorientation", handleOrientation);
        }
        // Remove listener after first interaction so we don't request endlessly
        document.removeEventListener('click', initTilt);
        document.removeEventListener('touchstart', initTilt);
    };

    // Attach to first user interaction (required by Apple iOS)
    document.addEventListener('click', initTilt);
    document.addEventListener('touchstart', initTilt);
});
