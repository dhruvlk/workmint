-- Workmint: sync the live About page (/about) with "public/About Us.docx".
-- Updates ONE row (pages.slug = 'about'): summary, body, SEO description.
-- Non-destructive: no deletes, no other pages touched. The title "About Workmint" is kept.
-- NOTE: this replaces any edits made to the About page in Admin → Pages since launch.
begin;
update public.pages set
  summary = $s$Your destination for technology, innovation and digital knowledge.$s$,
  meta_description = $m$Workmint simplifies technology with clear articles on AI, tech news, software, web development, cybersecurity and gadgets. Learn Smart. Work Better.$m$,
  content_html = $h$
<p>Welcome to WORKMINT, your destination for technology, innovation, and digital knowledge.</p>
<p>At WORKMINT, we believe technology should be easy to understand, accessible to everyone, and useful in everyday life. Our mission is to simplify the world of technology and help readers stay informed, learn new skills, and make smarter digital decisions.</p>
<p>Whether you're a technology enthusiast, a student, a developer, or someone curious about the latest digital trends, WORKMINT is here to keep you informed and inspired.</p>
<h2>What We Cover</h2>
<p>At WORKMINT, we explore a wide range of technology-related topics, including:</p>
<ul>
<li><strong>Artificial Intelligence (AI)</strong>: Discover AI tools, innovations, practical applications, and the latest developments in artificial intelligence.</li>
<li><strong>Technology News</strong>: Stay updated with important technology trends, innovations, and industry developments.</li>
<li><strong>Software &amp; Applications</strong>: Explore useful software, applications, digital tools, and detailed guides.</li>
<li><strong>Web Development</strong>: Learn about website development, programming, coding technologies, and web-related tutorials.</li>
<li><strong>Cybersecurity</strong>: Understand online safety, digital privacy, cybersecurity practices, and emerging threats.</li>
<li><strong>Gadgets &amp; Reviews</strong>: Explore technology products, comparisons, features, and helpful buying guides.</li>
</ul>
<p>Our goal is to provide informative and practical content that helps readers understand and use technology more effectively.</p>
<h2>Our Mission</h2>
<p>Our mission is simple: To make technology knowledge accessible, understandable, and valuable for everyone.</p>
<p>We aim to publish informative, engaging, and useful content that helps our readers learn something new, explore digital possibilities, and stay ahead in an ever-changing technological world.</p>
<h2>Our Vision</h2>
<p>We envision WORKMINT becoming a trusted technology information platform where people can discover reliable insights, explore innovations, and expand their digital knowledge.</p>
<p>We are committed to continuously improving our content and building a platform that readers can rely on.</p>
<h2>Why Choose WORKMINT?</h2>
<ul>
<li><strong>Easy-to-Understand Content</strong>: We aim to explain complex technology topics in simple and clear language.</li>
<li><strong>Informative Guides</strong>: We focus on practical tutorials, helpful resources, and useful explanations.</li>
<li><strong>Technology Updates</strong>: We cover relevant developments and emerging digital trends.</li>
<li><strong>Reader-Focused Approach</strong>: We prioritize content that addresses readers' interests and informational needs.</li>
<li><strong>Continuous Learning</strong>: We believe in learning, exploring, and growing alongside technology.</li>
</ul>
<h2>Our Commitment to Quality</h2>
<p>We believe quality matters more than quantity. Our aim is to create original, useful, and informative content backed by appropriate research and reliable sources.</p>
<p>We continuously work to improve our articles, maintain accuracy, and provide a better reading experience for our audience.</p>
<h2>Join the WORKMINT Community</h2>
<p>Technology never stops evolving, and neither does the opportunity to learn.</p>
<p>Explore our <a href="/latest">latest articles</a>, discover useful digital tools, and stay connected with the world of technology.</p>
<p>Thank you for being part of our journey.</p>
<p><strong>WORKMINT – Learn Smart. Work Better.</strong></p>
<p><strong>Explore Technology. Discover Innovation. Grow Smarter.</strong></p>
$h$
where slug = 'about';
-- expect: UPDATE 1
select slug, title, status, char_length(content_html) as body_chars, updated_at from public.pages where slug = 'about';
commit;
