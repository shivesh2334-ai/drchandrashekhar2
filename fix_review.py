import re

with open('index.html', 'r') as f:
    content = f.read()

# Fix IDs and classes
content = content.replace('id="Book Appointment"', 'id="book-appointment"')
content = content.replace('class="Book Appointment fade-in"', 'class="book-appointment fade-in"')
content = content.replace('href="#Book Appointment"', 'href="#book-appointment"')

content = content.replace('id="Visit Clinic"', 'id="visit-clinic"')
content = content.replace('class="Visit Clinic fade-in"', 'class="visit-clinic fade-in"')
content = content.replace('href="#Visit Clinic"', 'href="#visit-clinic"')

# Fix shadowing
content = content.replace(
    '(entries, observer) =>',
    '(entries, obs) =>'
)
content = content.replace(
    'observer.unobserve(',
    'obs.unobserve('
)

# Add keyboard event handling for hamburger
js_orig = '''hamburger.addEventListener('click', () => {
        navLinks.classList.toggle('active');
        hamburger.classList.toggle('active');
    });'''

js_new = '''hamburger.addEventListener('click', () => {
        navLinks.classList.toggle('active');
        hamburger.classList.toggle('active');
    });
    hamburger.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            navLinks.classList.toggle('active');
            hamburger.classList.toggle('active');
        }
    });'''

content = content.replace(js_orig, js_new)

with open('index.html', 'w') as f:
    f.write(content)

print("Done")
