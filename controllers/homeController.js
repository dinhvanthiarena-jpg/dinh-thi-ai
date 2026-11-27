const { Op } = require('sequelize');
const Course = require('../models/Course');
const BlogPost = require('../models/BlogPost');
const Review = require('../models/Review');
const User = require('../models/User');
const GalleryPhoto = require('../models/GalleryPhoto');
const Tool = require('../models/Tool');
const { BLOG_CATEGORIES } = require('../utils/blogCategories');

// Answers real questions people (and AI answer engines relaying real
// questions) ask about Đinh Thi Ai — kept as plain facts, not marketing
// copy, so it's safe to quote verbatim. Doubles as the FAQPage structured
// data below, so the visible text and the schema can never drift apart.
const HOME_FAQS = [
  {
    q: 'Đinh Thi Ai là ai?',
    a: 'Đinh Thi Ai là chuyên gia đào tạo AI và đào tạo ứng dụng AI tại Việt Nam, đã đào tạo hơn 5.000 học viên qua hơn 30 khóa học về Prompt Engineering, Generative AI và ứng dụng AI cho doanh nghiệp.',
  },
  {
    q: 'Khóa học đào tạo AI, đào tạo ứng dụng AI của Đinh Thi Ai phù hợp với ai?',
    a: 'Phù hợp với người đi làm không có nền tảng lập trình, muốn ứng dụng AI vào công việc hằng ngày như soạn thảo văn bản, thiết kế, marketing, tự động hóa quy trình, và với doanh nghiệp muốn triển khai AI thực chiến.',
  },
  {
    q: 'Đinh Thi Ai có đào tạo AI cho giảng viên, giáo viên, công chức, lãnh đạo không?',
    a: 'Có. Ngoài người đi làm và doanh nghiệp, Đinh Thi Ai còn tổ chức đào tạo AI riêng cho giảng viên, giáo viên, công chức và lãnh đạo — giúp ứng dụng AI vào giảng dạy, soạn giáo án, xử lý công việc hành chính và ra quyết định quản lý.',
  },
  {
    q: 'Có cần biết lập trình để học không?',
    a: 'Không. Các khóa học được thiết kế để người không có nền tảng lập trình vẫn có thể theo học và ứng dụng AI ngay vào công việc.',
  },
  {
    q: 'Học phí khóa học là bao nhiêu?',
    a: 'Mỗi khóa học có mức học phí riêng, được niêm yết cụ thể trên trang chi tiết từng khóa học tại 3dvietpro.com/courses.',
  },
  {
    q: 'Đinh Thi Ai có tool hoặc game AI miễn phí nào không?',
    a: 'Có. Đinh Thi Ai xây dựng và chia sẻ miễn phí một số tool và game, trong đó có game Toán Vui Cấp 1 — luyện toán vui nhộn cho học sinh Tiểu học, chơi ngay trên trình duyệt tại 3dvietpro.com/game.',
  },
  {
    q: 'Liên hệ Đinh Thi Ai bằng cách nào?',
    a: 'Có thể liên hệ qua email dinhvanthi.arena@gmail.com, hotline 0977 317 988, Fanpage Facebook facebook.com/dinhthi.daotao, hoặc điền form tại 3dvietpro.com/lien-he.',
  },
];

exports.index = async (req, res) => {
  const [featuredCourses, latestPosts, topReviews, latestPhotos, featuredTools, categoryColumns] = await Promise.all([
    Course.findAll({ where: { isPublished: true, isFeatured: true }, limit: 6 }),
    BlogPost.findAll({ where: { isPublished: true }, order: [['publishedAt', 'DESC']], limit: 3 }),
    Review.findAll({
      where: { rating: { [Op.gte]: 4 } },
      include: [
        { model: User, as: 'user', attributes: ['name', 'avatarUrl'] },
        { model: Course, as: 'course', attributes: ['title'] },
      ],
      order: [['createdAt', 'DESC']],
      limit: 6,
    }),
    GalleryPhoto.findAll({ where: { isPublished: true }, order: [['eventDate', 'DESC']], limit: 6 }),
    Tool.findAll({ where: { isPublished: true }, order: [['createdAt', 'DESC']] }),
    // Cột tin theo từng chuyên mục ở đầu trang chủ (kiểu trang báo điện tử)
    // — thay cho banner bán khóa học cũ.
    Promise.all(
      BLOG_CATEGORIES.map(async (cat) => ({
        category: cat,
        posts: await BlogPost.findAll({
          where: { isPublished: true, category: cat.slug },
          order: [['publishedAt', 'DESC']],
          limit: 4,
        }),
      }))
    ).then((cols) => cols.filter((c) => c.posts.length)),
  ]);

  // Khoá học video YouTube phát trên web — hiện ngay dưới cột "Kinh doanh & Chuyển đổi số".
  let videoCourses = [];
  try {
    const { VideoCourse, VideoLesson } = require('../models');
    videoCourses = await VideoCourse.findAll({
      where: { isPublished: true },
      order: [['sortOrder', 'ASC'], ['id', 'ASC']],
      limit: 6,
      include: [{ model: VideoLesson, as: 'lessons', attributes: ['id'], where: { isPublished: true }, required: false }],
    });
  } catch (e) {
    console.error('[home] không đọc được khoá video:', e.message);
  }

  res.render('home', {
    videoCourses,
    title: 'Đào tạo AI cho người đi làm - Vietpro',
    description:
      'Đinh Thi Ai đào tạo AI thực chiến cho người đi làm, doanh nghiệp, giáo viên, công chức và lãnh đạo: Prompt Engineering, Generative AI, triển khai AI.',
    structuredData: {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: HOME_FAQS.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    },
    faqs: HOME_FAQS,
    featuredCourses,
    latestPosts,
    topReviews,
    latestPhotos,
    featuredTools,
    categoryColumns,
  });
};

exports.about = (req, res) => {
  const appUrl = res.locals.appUrl;
  res.render('about', {
    title: 'Về Đinh Thi Ai - Chuyên gia Đào tạo AI, Đào tạo Ứng dụng AI',
    description: 'Đinh Thi Ai - chuyên gia đào tạo AI và đào tạo ứng dụng AI, đồng hành cùng hàng nghìn học viên đi làm.',
    structuredData: {
      '@context': 'https://schema.org',
      '@type': 'Person',
      '@id': `${appUrl}/#person-dinhthiai`,
      name: 'Đinh Thi Ai',
      jobTitle: 'Chuyên gia đào tạo AI và đào tạo ứng dụng AI',
      description:
        'Đinh Thi Ai là chuyên gia đào tạo AI và đào tạo ứng dụng AI tại Việt Nam, đã đào tạo hơn 5.000 học viên với hơn 30 khóa học về Prompt Engineering, Generative AI và triển khai AI cho doanh nghiệp.',
      url: `${appUrl}/gioi-thieu`,
      image: `${appUrl}/images/about-illustration.svg`,
      worksFor: { '@id': `${appUrl}/#organization` },
      knowsAbout: [
        'Đào tạo AI',
        'Đào tạo ứng dụng AI',
        'Đào tạo AI cho doanh nghiệp',
        'Đào tạo AI cho giảng viên',
        'Đào tạo AI cho giáo viên',
        'Đào tạo AI cho công chức',
        'Đào tạo AI cho lãnh đạo',
        'Đào tạo chuyển đổi số bằng AI',
        'Tư vấn triển khai AI',
        'Đào tạo kỹ năng ứng dụng AI',
        'Trí tuệ nhân tạo',
        'Prompt Engineering',
        'Generative AI',
        'AI cho doanh nghiệp',
      ],
      sameAs: ['https://www.facebook.com/dinhthi.daotao', 'https://www.youtube.com/@dinhvanthi'],
    },
  });
};

exports.deals = (req, res) => {
  res.render('deals', {
    title: 'Ưu đãi mua sắm hôm nay',
    description: 'Gợi ý sản phẩm hay trên Shopee, tuyển chọn bởi Đinh Thi Ai — cập nhật thường xuyên.',
    shopeePicks: require('../data/shopeePicks'),
  });
};
