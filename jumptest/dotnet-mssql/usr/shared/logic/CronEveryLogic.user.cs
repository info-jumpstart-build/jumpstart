
using System;


namespace jumptest
{
   
    public interface ICronEveryUserLogic : ICronEveryLogic
    {
        // User-defined methods
    }

    public class CronEveryUserLogic : CronEveryLogic, ICronEveryUserLogic
    {
        public CronEveryUserLogic()
        {
           
        }
        
    }
}

