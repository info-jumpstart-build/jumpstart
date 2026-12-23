
using System;


namespace jumptest
{
   
    public interface IExecStatusUserLogic : IExecStatusLogic
    {
        // User-defined methods
    }

    public class ExecStatusUserLogic : ExecStatusLogic, IExecStatusUserLogic
    {
        public ExecStatusUserLogic()
        {
           
        }
        
    }
}

