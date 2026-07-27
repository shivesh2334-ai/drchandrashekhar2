import re

with open('index.html', 'r') as f:
    content = f.read()

# Add active animation to hamburger
content = content.replace(
    '.hamburger span {\n            width: 25px;',
    '.hamburger.active span:nth-child(1) {\n            transform: translateY(7px) rotate(45deg);\n        }\n        .hamburger.active span:nth-child(2) {\n            opacity: 0;\n        }\n        .hamburger.active span:nth-child(3) {\n            transform: translateY(-7px) rotate(-45deg);\n        }\n\n        .hamburger span {\n            width: 25px;'
)

# Update media queries for 550px
content = content.replace(
'''        @media (max-width: 550px) {
            .container {
                padding: 0 18px;
            }
            .stats {
                justify-content: space-between;
            }
            .contact-card {
                width: 100%;
            }
            .hero-buttons .btn {
                padding: 10px 20px;
            }
        }''',
'''        @media (max-width: 550px) {
            .container {
                padding: 0 18px;
            }
            .stats {
                flex-direction: column;
                gap: 1.5rem;
                align-items: center;
            }
            .contact-card {
                width: 100%;
            }
            .hero-buttons {
                display: flex;
                flex-direction: column;
                gap: 1rem;
            }
            .hero-buttons .btn {
                width: 100%;
                justify-content: center;
                padding: 14px 20px;
            }
        }'''
)

# Add fade-in animation base classes
content = content.replace(
    '</style>',
    '''
        /* Fade-in animations */
        .fade-in {
            opacity: 0;
            transform: translateY(20px);
            transition: opacity 0.6s ease-out, transform 0.6s ease-out;
        }
        .fade-in.visible {
            opacity: 1;
            transform: translateY(0);
        }
    </style>'''
)

# Apply fade-in to sections
content = content.replace('<section id="about" class="about">', '<section id="about" class="about fade-in">')
content = content.replace('<section class="education">', '<section class="education fade-in">')
content = content.replace('<section id="services" class="services">', '<section id="services" class="services fade-in">')
content = content.replace('<section id="Book Appointment" class="Book Appointment">', '<section id="Book Appointment" class="Book Appointment fade-in">')
content = content.replace('<section id="Visit Clinic" class="Visit Clinic">', '<section id="Visit Clinic" class="Visit Clinic fade-in">')

# Add aria labels
content = content.replace('<div class="hamburger" id="hamburger">', '<div class="hamburger" id="hamburger" aria-label="Toggle navigation" role="button" tabindex="0">')

# Update JS for hamburger and IntersectionObserver
js_to_add = '''
    // Intersection Observer for fade-in animations
    const observerOptions = {
        root: null,
        rootMargin: '0px',
        threshold: 0.15
    };
    
    const observer = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                observer.unobserve(entry.target);
            }
        });
    }, observerOptions);
    
    document.querySelectorAll('.fade-in').forEach(section => {
        observer.observe(section);
    });
'''

content = content.replace(
    '''hamburger.addEventListener('click', () => {
        navLinks.classList.toggle('active');
    });''',
    '''hamburger.addEventListener('click', () => {
        navLinks.classList.toggle('active');
        hamburger.classList.toggle('active');
    });'''
)

content = content.replace(
    '''navLinks.classList.remove('active');
        });''',
    '''navLinks.classList.remove('active');
            hamburger.classList.remove('active');
        });'''
)

content = content.replace('</script>', js_to_add + '\n</script>')

with open('index.html', 'w') as f:
    f.write(content)

print("Done")
