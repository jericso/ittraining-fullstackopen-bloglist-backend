const assert = require('node:assert');
const { test, after, beforeEach } = require('node:test');
const mongoose = require('mongoose');
const supertest = require('supertest');
const app = require('../app');
const helper = require('./test_helper');
const Blog = require('../models/blog');

const api = supertest(app);

beforeEach(async () => {
  await Blog.deleteMany({});
  let blogObject = new Blog(helper.initialBlogs[0]);
  await blogObject.save();
  blogObject = new Blog(helper.initialBlogs[1]);
  await blogObject.save();
});

test('blogs are returned as json', async () => {
  await api
    .get('/api/blogs')
    .expect(200)
    .expect('Content-Type', /application\/json/);
});

test('all blogs are returned', async () => {
  const response = await api.get('/api/blogs');

  assert.strictEqual(response.body.length, helper.initialBlogs.length);
});

test('unique identifier property of blogs is named id', async () => {
  const response = await api.get('/api/blogs');
  assert(response.body.length > 0, 'no blogs returned');

  const blogs = await Blog.find({});
  const dbIds = blogs.map((b) => b._id.toString());

  for (const blog of response.body) {
    assert(blog.id, 'blog is missing id');
    assert(!('_id' in blog), 'blog still has _id');
    assert(dbIds.includes(blog.id), `id ${blog.id} is not a real _id`);
  }
});

test('a blog can be added', async () => {
  const newBlog = {
    title: 'Test Blog',
    author: 'Test Author',
    url: 'https://example.com/test-blog',
    likes: 0,
  };

  await api
    .post('/api/blogs')
    .send(newBlog)
    .expect(201)
    .expect('Content-Type', /application\/json/);

  const blogsAtEnd = await helper.blogsInDb();
  assert.strictEqual(blogsAtEnd.length, helper.initialBlogs.length + 1);

  const contents = blogsAtEnd.map((b) => b.title);
  assert(contents.includes('Test Blog'));
});

test('a blog with no likes value is saved with zero likes', async () => {
  const newBlog = {
    title: 'Test Blog',
    author: 'Test Author',
    url: 'https://example.com/test-blog',
  };

  const resultBlog = await api
    .post('/api/blogs')
    .send(newBlog)
    .expect(201)
    .expect('Content-Type', /application\/json/);

  assert.strictEqual(resultBlog.body.likes, 0);
});

test('a blog with no title or url returns 400', async () => {
  const newNoTitleBlog = {
    author: 'Test Author',
    url: 'https://example.com/test-blog',
  };

  const newNoUrlBlog = {
    title: 'Test Blog',
    author: 'Test Author',
  };

  await api.post('/api/blogs').send(newNoTitleBlog).expect(400);

  await api.post('/api/blogs').send(newNoUrlBlog).expect(400);

  const response = await api.get('/api/blogs');

  assert.strictEqual(response.body.length, helper.initialBlogs.length);
});

after(async () => {
  await mongoose.connection.close();
});
