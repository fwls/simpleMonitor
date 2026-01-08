import tls from 'tls';
import { URL } from 'url';

/**
 * 检查SSL证书信息
 * @param {string} url - 目标URL
 * @returns {Promise<Object>} 证书信息
 */
export const checkSSLCertificate = async (url) => {
  return new Promise((resolve, reject) => {
    try {
      // 解析URL
      let hostname;
      let port = 443;

      if (url.startsWith('https://')) {
        const parsedUrl = new URL(url);
        hostname = parsedUrl.hostname;
        if (parsedUrl.port) {
          port = parseInt(parsedUrl.port);
        }
      } else if (url.includes(':')) {
        // 简单的 hostname:port 格式
        const [host, portStr] = url.split(':');
        hostname = host.trim();
        port = parseInt(portStr);
      } else {
        // 只有hostname
        hostname = url.trim();
      }

      if (!hostname) {
        reject(new Error('Invalid hostname'));
        return;
      }

      // 连接到服务器获取证书
      const socket = tls.connect(port, hostname, { servername: hostname }, () => {
        const cert = socket.getPeerCertificate();

        if (!cert || Object.keys(cert).length === 0) {
          socket.destroy();
          reject(new Error('No certificate found'));
          return;
        }

        // 计算证书过期信息
        const now = new Date();
        const validFrom = new Date(cert.valid_from);
        const validTo = new Date(cert.valid_to);
        const daysRemaining = Math.floor((validTo - now) / (1000 * 60 * 60 * 24));

        // 检查证书是否过期
        const isExpired = now > validTo;
        const isAboutToExpire = !isExpired && daysRemaining <= 30;

        const certInfo = {
          subject: cert.subject,
          issuer: cert.issuer,
          validFrom: cert.valid_from,
          validTo: cert.valid_to,
          daysRemaining,
          isExpired,
          isAboutToExpire,
          fingerprint: cert.fingerprint,
          serialNumber: cert.serialNumber,
          altNames: cert.subjectaltname || ''
        };

        socket.destroy();
        resolve(certInfo);
      });

      socket.on('error', (error) => {
        reject(error);
      });

      socket.setTimeout(10000, () => {
        socket.destroy();
        reject(new Error('Connection timeout'));
      });

    } catch (error) {
      reject(error);
    }
  });
};

/**
 * 根据配置检查证书是否需要告警
 * @param {Object} certInfo - 证书信息
 * @param {Object} sslConfig - SSL配置
 * @returns {boolean} 是否需要告警
 */
export const shouldAlertForCertificate = (certInfo, sslConfig) => {
  if (!sslConfig || !sslConfig.alertDays) {
    return false;
  }

  // 如果证书已过期，立即告警
  if (certInfo.isExpired) {
    return true;
  }

  // 如果剩余天数小于等于阈值，告警
  return certInfo.daysRemaining <= parseInt(sslConfig.alertDays);
};
