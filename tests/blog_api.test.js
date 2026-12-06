const assert = require('node:assert');
const { test, after, beforeEach, describe } = require('node:test');
const mongoose = require('mongoose');
const supertest = require('supertest');
const app = require('../app');
const helper = require('./test_helper');
const Blog = require('../models/blog');

const api = supertest(app);

describe('when there are initially some blogs saved', () => {
  beforeEach(async () => {
    await Blog.deleteMany({});
    await Blog.insertMany(helper.initialBlogs);
  });

  describe('retrieval of blogs', () => {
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

      const blogsInDb = await helper.blogsInDb();
      const dbIds = blogsInDb.map((b) => b.id);

      for (const blog of response.body) {
        assert(blog.id, 'blog is missing id');
        assert(!('_id' in blog), 'blog still has _id');
        assert(dbIds.includes(blog.id), `id ${blog.id} is not a real _id`);
      }
    });
  });

  describe('addition of a new blog', () => {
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

      const blogsAtEnd = await helper.blogsInDb();

      assert.strictEqual(blogsAtEnd.length, helper.initialBlogs.length);
    });
  });

  describe('deletion of a blog', () => {
    test('deletion succeeds with status code 204 if id is valid', async () => {
      const blogsAtStart = await helper.blogsInDb();
      const blogToDelete = blogsAtStart[0];

      await api.delete(`/api/blogs/${blogToDelete.id}`).expect(204);

      const blogsAtEnd = await helper.blogsInDb();

      const ids = blogsAtEnd.map((b) => b.id);
      assert(!ids.includes(blogToDelete.id));

      assert.strictEqual(blogsAtEnd.length, helper.initialBlogs.length - 1);
    });
  });

  describe('updating a blog', () => {
    test('update fails if id is invalid', async () => {
      await api.put('/api/blogs/abc').send({ likes: 1 }).expect(400);
    });

    test('update succeeds if likes are updated', async () => {
      const blogsAtStart = await helper.blogsInDb();
      const blogToUpdate = blogsAtStart[0];

      await api
        .put(`/api/blogs/${blogToUpdate.id}`)
        .send({ ...blogToUpdate, likes: blogToUpdate.likes + 1 })
        .expect(200);

      const blogsAtEnd = await helper.blogsInDb();
      const updatedBlog = blogsAtEnd.find((b) => b.id === blogToUpdate.id);

      assert.strictEqual(updatedBlog.likes, blogToUpdate.likes + 1);
    });
  });
});

after(async () => {
  await mongoose.connection.close();
});
