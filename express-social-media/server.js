const express = require('express');
const jwt = require('jsonwebtoken'); 
const multer = require('multer');
const app = express();
const PORT = 3000;

// Middleware to parse JSON bodies 
app.use(express.json());

// Variables to store user and post data 
let users = []; 
let posts = [];
let postIdCounter = 1;

// Test the server 
app.get('/', (req, res) => {
    res.send('Welcome to the Express Social Media API!');
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});

const SECRET_KEY = "9655e997644fb5181c21afad34a927de83c465e32466b324053eb9f45d02855c7ca983f4ed43a149fb31e2c72c432640283714463641fd5ef8da1f476a43d025";

// Simple register route to populate the users array
app.post('/register', (req, res) => {
    const { username, password } = req.body;
    users.push({ username, password });
    res.status(201).json({ message: "User registered successfully!" });
});

// Login route to issue a JWT
app.post('/login', (req, res) => {
    const { username, password } = req.body;
    const user = users.find(u => u.username === username && u.password === password);
    
    if (user) {
        const token = jwt.sign({ username: user.username }, SECRET_KEY, { expiresIn: '1h' });
        res.json({ token });
    } else {
        res.status(401).json({ message: "Invalid credentials" });
    }
});

// Middleware to handle user authentication 
const authenticateJWT = (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (authHeader) {
        const token = authHeader.split(' ')[1];
        jwt.verify(token, SECRET_KEY, (err, user) => {
            if (err) return res.sendStatus(403);
            req.user = user;
            next();
        });
    } else {
        res.sendStatus(401);
    }
};

// CREATE a post 
app.post('/posts', authenticateJWT, (req, res) => {
    const { content } = req.body;
    const newPost = {
        id: postIdCounter++,
        author: req.user.username,
        content: content
    };
    posts.push(newPost);
    res.status(201).json(newPost);
});

// READ all posts (Includes Pagination) 
app.get('/posts', (req, res) => {
    // Implement pagination for displaying posts [cite: 30]
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 5;
    const startIndex = (page - 1) * limit;
    const endIndex = page * limit;

    const paginatedPosts = posts.slice(startIndex, endIndex);
    res.json({
        page,
        limit,
        totalPosts: posts.length,
        data: paginatedPosts
    });
});

// UPDATE a post 
app.put('/posts/:id', authenticateJWT, (req, res) => {
    const postId = parseInt(req.params.id);
    const post = posts.find(p => p.id === postId);

    if (!post) return res.status(404).json({ message: "Post not found" });
    if (post.author !== req.user.username) return res.status(403).json({ message: "Unauthorized" });

    post.content = req.body.content || post.content;
    res.json(post);
});

// DELETE a post
app.delete('/posts/:id', authenticateJWT, (req, res) => {
    const postId = parseInt(req.params.id);
    const postIndex = posts.findIndex(p => p.id === postId);

    if (postIndex === -1) return res.status(404).json({ message: "Post not found" });
    if (posts[postIndex].author !== req.user.username) return res.status(403).json({ message: "Unauthorized" });

    posts.splice(postIndex, 1);
    res.json({ message: "Post deleted" });
});

// Setup Multer storage
const upload = multer({ dest: 'uploads/' });

// Allow users to upload images to their posts 
app.post('/posts/:id/image', authenticateJWT, upload.single('postImage'), (req, res) => {
    const postId = parseInt(req.params.id);
    const post = posts.find(p => p.id === postId);

    if (!post) return res.status(404).json({ message: "Post not found" });
    if (post.author !== req.user.username) return res.status(403).json({ message: "Unauthorized" });

    post.imageUrl = req.file.path;
    res.json({ message: "Image uploaded successfully", post });
});

app.set('view engine', 'hbs');

// Simple route to render dynamic HTML 
app.get('/view-posts', (req, res) => {
    res.render('index', { posts: posts });
});